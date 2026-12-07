import "server-only";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { OdaMcpClient } from "./mcp";
import {
  authorizeUrl,
  callbackUrl,
  createState,
  exchangeCode,
  pkcePair,
  readState,
  refreshTokens,
  registerClient,
  revokeToken,
  type OdaTokens,
} from "./oauth";
import { OdaError, type OdaApi } from "./types";

export const NOT_CONNECTED = "Oda er ikke koblet til. Koble til under Innstillinger.";
const EXPIRED = "Oda-innloggingen har gått ut. Koble til Oda på nytt under Innstillinger.";
// Fornyer litt før tokenet går ut, så et kall ikke rekker å feile underveis.
const REFRESH_MARGIN_MS = 2 * 60_000;

interface Row {
  client_id: string;
  redirect_uri: string;
  access_token_encrypted: string | null;
  refresh_token_encrypted: string | null;
  expires_at: string | null;
  connected_at: string | null;
  last_used_at: string | null;
}

async function loadRow(): Promise<Row | null> {
  const db = createAdminClient();
  const { data } = await db
    .from("oda_mcp_connection")
    .select("client_id, redirect_uri, access_token_encrypted, refresh_token_encrypted, expires_at, connected_at, last_used_at")
    .eq("id", 1)
    .maybeSingle();
  return data;
}

async function saveTokens(tokens: OdaTokens, extra: { connected_at?: string } = {}): Promise<void> {
  const db = createAdminClient();
  await db
    .from("oda_mcp_connection")
    .update({
      access_token_encrypted: encryptSecret(tokens.accessToken),
      refresh_token_encrypted: tokens.refreshToken ? encryptSecret(tokens.refreshToken) : null,
      expires_at: tokens.expiresAt,
      last_used_at: new Date().toISOString(),
      ...extra,
    })
    .eq("id", 1);
}

async function clearTokens(): Promise<void> {
  const db = createAdminClient();
  await db
    .from("oda_mcp_connection")
    .update({ access_token_encrypted: null, refresh_token_encrypted: null, expires_at: null, connected_at: null })
    .eq("id", 1);
}

const decrypt = (s: string | null): string | null => {
  if (!s) return null;
  try {
    return decryptSecret(s);
  } catch {
    return null;
  }
};

export interface OdaStatus {
  connected: boolean;
  connectedAt: string | null;
  lastUsedAt: string | null;
}

export async function odaStatus(): Promise<OdaStatus> {
  const row = await loadRow();
  return {
    connected: !!row?.access_token_encrypted,
    connectedAt: row?.connected_at ?? null,
    lastUsedAt: row?.last_used_at ?? null,
  };
}

/**
 * Starter innloggingen hos Oda og gir adressen brukeren skal sendes til. Klienten registreres hos Oda
 * første gang (og på nytt bare hvis tilbakeadressen er endret).
 */
export async function startOdaLogin(origin: string): Promise<string> {
  const redirectUri = callbackUrl(origin);
  let row = await loadRow();
  if (!row || row.redirect_uri !== redirectUri) {
    const clientId = await registerClient(redirectUri);
    const db = createAdminClient();
    await db.from("oda_mcp_connection").upsert({ id: 1, client_id: clientId, redirect_uri: redirectUri });
    row = { ...(row ?? ({} as Row)), client_id: clientId, redirect_uri: redirectUri };
  }
  const { verifier, challenge } = pkcePair();
  return authorizeUrl({ clientId: row.client_id, redirectUri, state: createState(verifier), challenge });
}

/** Fullfører innloggingen med koden Oda sendte tilbake. */
export async function finishOdaLogin(code: string, state: string | null): Promise<void> {
  const verifier = readState(state);
  if (!verifier) throw new OdaError("Innloggingen tok for lang tid eller var ugyldig. Prøv igjen.", "auth");
  const row = await loadRow();
  if (!row) throw new OdaError("Start innloggingen på nytt fra Innstillinger.", "auth");
  const tokens = await exchangeCode({ clientId: row.client_id, redirectUri: row.redirect_uri, code, verifier });
  await saveTokens(tokens, { connected_at: new Date().toISOString() });
  // Den gamle koblingen (e-post, økt og ev. passord) skal ikke ligge igjen.
  const db = createAdminClient();
  await db.from("oda_connection").delete().eq("id", 1);
}

/** Kobler fra: trekker tilbake tilgangen hos Oda og sletter tokenene. */
export async function disconnectOdaSession(): Promise<void> {
  const row = await loadRow();
  if (!row) return;
  const token = decrypt(row.refresh_token_encrypted) ?? decrypt(row.access_token_encrypted);
  if (token) await revokeToken({ clientId: row.client_id, token });
  await clearTokens();
}

async function refresh(row: Row): Promise<string> {
  const refreshToken = decrypt(row.refresh_token_encrypted);
  if (!refreshToken) {
    await clearTokens();
    throw new OdaError(EXPIRED, "auth");
  }
  try {
    const tokens = await refreshTokens({ clientId: row.client_id, refreshToken });
    await saveTokens(tokens);
    return tokens.accessToken;
  } catch (e) {
    if (!(e instanceof OdaError && e.kind === "auth")) throw e;
    // Et annet kall kan ha fornyet samtidig (refresh-tokenet byttes ved hver fornyelse). Bruk i så fall det nye.
    const latest = await loadRow();
    if (latest && latest.refresh_token_encrypted !== row.refresh_token_encrypted) {
      const access = decrypt(latest.access_token_encrypted);
      if (access) return access;
    }
    await clearTokens();
    throw new OdaError(EXPIRED, "auth");
  }
}

/**
 * Kjører `fn` mot Odas MCP-server med familiens token. Tokenet fornyes når det snart går ut, og ett kall som
 * feiler med utløpt innlogging prøves én gang til med fornyet token.
 */
export async function withOda<T>(fn: (oda: OdaApi) => Promise<T>): Promise<T> {
  const row = await loadRow();
  let access = decrypt(row?.access_token_encrypted ?? null);
  if (!row || !access) throw new OdaError(NOT_CONNECTED, "auth");

  const expiresAt = row.expires_at ? Date.parse(row.expires_at) : null;
  if (expiresAt !== null && expiresAt - REFRESH_MARGIN_MS < Date.now()) access = await refresh(row);

  const markUsed = async () => {
    const db = createAdminClient();
    await db.from("oda_mcp_connection").update({ last_used_at: new Date().toISOString() }).eq("id", 1);
  };

  try {
    const result = await fn(new OdaMcpClient(access));
    await markUsed();
    return result;
  } catch (e) {
    if (!(e instanceof OdaError && e.kind === "auth")) throw e;
    const fresh = await refresh((await loadRow()) ?? row);
    const result = await fn(new OdaMcpClient(fresh));
    await markUsed();
    return result;
  }
}
