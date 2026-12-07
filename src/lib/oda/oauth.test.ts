import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { authorizeUrl, callbackUrl, challengeFor, createState, pkcePair, readState } from "./oauth";

const key = randomBytes(32);

describe("PKCE", () => {
  it("lager en S256-utfordring fra nøkkelen", () => {
    const { verifier, challenge } = pkcePair();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(challenge).toBe(challengeFor(verifier));
    // Eksempelet fra RFC 7636.
    expect(challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });
});

describe("state", () => {
  it("gir tilbake nøkkelen før den utløper", () => {
    const state = createState("hemmelig", 1_000, key);
    expect(readState(state, 2_000, key)).toBe("hemmelig");
  });
  it("avviser utløpt, endret eller fremmed state", () => {
    const state = createState("hemmelig", 1_000, key);
    expect(readState(state, 1_000 + 11 * 60_000, key)).toBeNull();
    expect(readState(state.slice(0, -2) + "xx", 2_000, key)).toBeNull();
    expect(readState(state, 2_000, randomBytes(32))).toBeNull();
    expect(readState(null, 2_000, key)).toBeNull();
  });
});

describe("adresser", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });
  it("bruker hovedadressen som tilbakeadresse når den finnes", () => {
    expect(callbackUrl("https://test.vercel.app")).toBe("https://test.vercel.app/api/oda/callback");
    process.env.NEXT_PUBLIC_SITE_URL = "https://familien.example/";
    expect(callbackUrl("https://test.vercel.app")).toBe("https://familien.example/api/oda/callback");
  });
  it("lager innloggingsadressen hos Oda med PKCE og ressursen", () => {
    const url = new URL(authorizeUrl({ clientId: "abc", redirectUri: "https://f/api/oda/callback", state: "s", challenge: "c" }));
    expect(url.origin + url.pathname).toBe("https://oda.com/o/authorize/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: "code",
      client_id: "abc",
      redirect_uri: "https://f/api/oda/callback",
      scope: "mcp",
      state: "s",
      code_challenge: "c",
      code_challenge_method: "S256",
      resource: "https://oda.com/mcp",
    });
  });
});
