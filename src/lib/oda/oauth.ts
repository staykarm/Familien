import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { ODA_MCP_URL, OdaError } from "./types";

// OAuth mot Oda (OAuth 2.1 med PKCE og dynamisk klientregistrering), som Oda beskriver for MCP-klienter.
// Endepunktene står i https://oda.com/.well-known/oauth-authorization-server.
const AUTHORIZE = "https://oda.com/o/authorize/";
const TOKEN = "https://oda.com/o/token/";
const REGISTER = "https://oda.com/o/register/";
const REVOKE = "https://oda.com/o/revoke_token/";
const SCOPE = "mcp";
const CALLBACK = "/api/oda/callback";
const STATE_TTL_MS = 10 * 60_000;

/**
 * Tilbakeadressen. Oda vil ha én klient per app, så vi registrerer bare hovedadressen (NEXT_PUBLIC_SITE_URL),
 * også når innloggingen startes fra en testversjon.
 */
export function callbackUrl(origin: string): string {
  return (process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || origin) + CALLBACK;
}

export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  return { verifier, challenge: challengeFor(verifier) };
}

export function challengeFor(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

/**
 * «state» bærer PKCE-nøkkelen kryptert (AES-GCM, så den heller ikke kan endres), slik at vi ikke trenger
 * en informasjonskapsel og innloggingen kan fullføres på hovedadressen.
 */
export function createState(verifier: string, now = Date.now(), key?: Buffer): string {
  return encryptSecret(JSON.stringify({ v: verifier, e: now + STATE_TTL_MS }), key);
}

/** Gir PKCE-nøkkelen hvis state er ekte og ikke utløpt, ellers null. */
export function readState(state: string | null, now = Date.now(), key?: Buffer): string | null {
  if (!state) return null;
  try {
    const { v, e } = JSON.parse(decryptSecret(state, key)) as { v?: unknown; e?: unknown };
    return typeof v === "string" && typeof e === "number" && e > now ? v : null;
  } catch {
    return null;
  }
}

export function authorizeUrl(p: { clientId: string; redirectUri: string; state: string; challenge: string }): string {
  const q = new URLSearchParams({
    response_type: "code",
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    scope: SCOPE,
    state: p.state,
    code_challenge: p.challenge,
    code_challenge_method: "S256",
    resource: ODA_MCP_URL,
  });
  return `${AUTHORIZE}?${q}`;
}

async function postForm(url: string, body: Record<string, string>): Promise<Response> {
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new OdaError("Får ikke kontakt med Oda akkurat nå.", "network");
  }
}

/** Registrerer Familien som klient hos Oda (offentlig klient, uten hemmelighet). */
export async function registerClient(redirectUri: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(REGISTER, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_name: "Familien",
        redirect_uris: [redirectUri],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        scope: SCOPE,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new OdaError("Får ikke kontakt med Oda akkurat nå.", "network");
  }
  const json = (await res.json().catch(() => null)) as { client_id?: unknown } | null;
  if (!res.ok || typeof json?.client_id !== "string") throw new OdaError(`Oda godtok ikke registreringen (${res.status}).`);
  return json.client_id;
}

export interface OdaTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: string | null;
}

function toTokens(json: { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown }, now = Date.now()): OdaTokens {
  if (typeof json.access_token !== "string") throw new OdaError("Oda ga ikke noe token.");
  return {
    accessToken: json.access_token,
    refreshToken: typeof json.refresh_token === "string" ? json.refresh_token : null,
    expiresAt: typeof json.expires_in === "number" ? new Date(now + json.expires_in * 1000).toISOString() : null,
  };
}

export async function exchangeCode(p: { clientId: string; redirectUri: string; code: string; verifier: string }): Promise<OdaTokens> {
  const res = await postForm(TOKEN, {
    grant_type: "authorization_code",
    code: p.code,
    redirect_uri: p.redirectUri,
    client_id: p.clientId,
    code_verifier: p.verifier,
    resource: ODA_MCP_URL,
  });
  if (!res.ok) throw new OdaError(`Oda godtok ikke innloggingen (${res.status}).`, "auth");
  return toTokens(await res.json());
}

/** Fornyer tokenet. Oda bytter også refresh-tokenet (rotasjon), så det nye må lagres. */
export async function refreshTokens(p: { clientId: string; refreshToken: string }): Promise<OdaTokens> {
  const res = await postForm(TOKEN, {
    grant_type: "refresh_token",
    refresh_token: p.refreshToken,
    client_id: p.clientId,
    resource: ODA_MCP_URL,
  });
  if (res.status === 400 || res.status === 401) {
    throw new OdaError("Oda-innloggingen har gått ut. Koble til Oda på nytt under Innstillinger.", "auth");
  }
  if (!res.ok) throw new OdaError(`Oda er opptatt akkurat nå (${res.status}). Prøv igjen om litt.`, "network");
  const tokens = toTokens(await res.json());
  return { ...tokens, refreshToken: tokens.refreshToken ?? p.refreshToken };
}

export async function revokeToken(p: { clientId: string; token: string }): Promise<void> {
  await postForm(REVOKE, { token: p.token, client_id: p.clientId }).catch(() => undefined);
}
