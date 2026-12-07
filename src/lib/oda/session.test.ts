import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// «Kryptering» som er lett å lese i testene.
vi.mock("@/lib/crypto", () => ({ encryptSecret: (s: string) => `enc:${s}`, decryptSecret: (s: string) => s.replace(/^enc:/, "") }));

let row: Record<string, unknown> | null = null;
const deleted: string[] = [];
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row }) }) }),
      update: (r: Record<string, unknown>) => ({
        eq: async () => {
          row = { ...row, ...r };
        },
      }),
      upsert: async (r: Record<string, unknown>) => {
        row = { ...row, ...r };
      },
      delete: () => ({
        eq: async () => {
          deleted.push(table);
        },
      }),
    }),
  }),
}));

const oauth = vi.hoisted(() => ({
  refreshTokens: vi.fn(),
  exchangeCode: vi.fn(),
  registerClient: vi.fn(async () => "klient-1"),
  revokeToken: vi.fn(async () => undefined),
}));
vi.mock("./oauth", async (orig) => ({ ...(await orig<typeof import("./oauth")>()), ...oauth }));

const usedTokens: string[] = [];
vi.mock("./mcp", () => ({
  OdaMcpClient: class {
    constructor(readonly token: string) {
      usedTokens.push(token);
    }
  },
}));

import { OdaError } from "./types";
import { disconnectOdaSession, startOdaLogin, withOda } from "./session";

const future = () => new Date(Date.now() + 3600_000).toISOString();

beforeEach(() => {
  usedTokens.length = 0;
  deleted.length = 0;
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_SITE_URL = "https://familien.example";
  row = {
    client_id: "klient-1",
    redirect_uri: "https://familien.example/api/oda/callback",
    access_token_encrypted: "enc:a1",
    refresh_token_encrypted: "enc:r1",
    expires_at: future(),
    connected_at: "2026-12-01T10:00:00Z",
    last_used_at: null,
  };
});

describe("withOda", () => {
  it("bruker tokenet som det er når det er gyldig", async () => {
    expect(await withOda(async () => "ok")).toBe("ok");
    expect(usedTokens).toEqual(["a1"]);
    expect(oauth.refreshTokens).not.toHaveBeenCalled();
    expect(row!.last_used_at).toBeTruthy();
  });

  it("fornyer før kallet når tokenet snart går ut, og lagrer det nye refresh-tokenet", async () => {
    row!.expires_at = new Date(Date.now() + 30_000).toISOString();
    oauth.refreshTokens.mockResolvedValueOnce({ accessToken: "a2", refreshToken: "r2", expiresAt: future() });
    await withOda(async () => "ok");
    expect(usedTokens).toEqual(["a2"]);
    expect(row!.refresh_token_encrypted).toBe("enc:r2");
  });

  it("prøver én gang til med fornyet token når Oda sier at innloggingen er utløpt", async () => {
    oauth.refreshTokens.mockResolvedValueOnce({ accessToken: "a2", refreshToken: "r2", expiresAt: future() });
    let calls = 0;
    const res = await withOda(async () => {
      if (calls++ === 0) throw new OdaError("utløpt", "auth");
      return "andre gang";
    });
    expect(res).toBe("andre gang");
    expect(usedTokens).toEqual(["a1", "a2"]);
  });

  it("sletter tokenene og ber om ny tilkobling når fornyelsen avvises", async () => {
    row!.expires_at = new Date(Date.now() - 1000).toISOString();
    oauth.refreshTokens.mockRejectedValueOnce(new OdaError("avvist", "auth"));
    await expect(withOda(async () => "ok")).rejects.toThrow(/Koble til Oda på nytt/);
    expect(row!.access_token_encrypted).toBeNull();
  });

  it("feiler tydelig når Oda ikke er koblet til", async () => {
    row = null;
    await expect(withOda(async () => "ok")).rejects.toThrow(/ikke koblet til/);
  });
});

describe("innlogging og frakobling", () => {
  it("gjenbruker klienten når tilbakeadressen er den samme", async () => {
    const url = new URL(await startOdaLogin("https://test.vercel.app"));
    expect(oauth.registerClient).not.toHaveBeenCalled();
    expect(url.searchParams.get("client_id")).toBe("klient-1");
    expect(url.searchParams.get("redirect_uri")).toBe("https://familien.example/api/oda/callback");
  });

  it("registrerer klienten første gang", async () => {
    row = null;
    await startOdaLogin("https://test.vercel.app");
    expect(oauth.registerClient).toHaveBeenCalledWith("https://familien.example/api/oda/callback");
    expect(row!.client_id).toBe("klient-1");
  });

  it("trekker tilbake tilgangen og sletter tokenene", async () => {
    await disconnectOdaSession();
    expect(oauth.revokeToken).toHaveBeenCalledWith({ clientId: "klient-1", token: "r1" });
    expect(row!.access_token_encrypted).toBeNull();
    expect(row!.client_id).toBe("klient-1");
  });
});
