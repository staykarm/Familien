import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { OdaMcpClient } from "./mcp";
import { OdaError } from "./types";

interface Sent {
  headers: Record<string, string>;
  body: { id?: number; method: string; params?: { name?: string; arguments?: Record<string, unknown> } };
}

function mockOda(handler: (body: Sent["body"]) => { status?: number; json?: unknown; sse?: unknown; headers?: Record<string, string> }) {
  const sent: Sent[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: { headers: Record<string, string>; body: string }) => {
      const body = JSON.parse(init.body);
      sent.push({ headers: init.headers, body });
      const r = handler(body);
      if (r.sse !== undefined) {
        return new Response(`event: message\ndata: ${JSON.stringify(r.sse)}\n\n`, {
          status: r.status ?? 200,
          headers: { "content-type": "text/event-stream", ...r.headers },
        });
      }
      return new Response(r.json === undefined ? "" : JSON.stringify(r.json), {
        status: r.status ?? (r.json === undefined ? 202 : 200),
        headers: { "content-type": "application/json", ...r.headers },
      });
    })
  );
  return sent;
}

const product = (id: number, name: string) => ({ id, name, description: "", price: "10", unit_price: "10", unit_name: "kr/stk" });

afterEach(() => vi.unstubAllGlobals());

describe("OdaMcpClient", () => {
  it("starter økten, søker i ett kall og sender token og sesjon", async () => {
    const sent = mockOda((b) => {
      if (b.method === "initialize") return { json: { jsonrpc: "2.0", id: b.id, result: { protocolVersion: "2025-06-18" } }, headers: { "mcp-session-id": "sess-1" } };
      if (b.method === "notifications/initialized") return {};
      const queries = b.params!.arguments!.queries as string[];
      return { sse: { jsonrpc: "2.0", id: b.id, result: { structuredContent: { result: queries.map((q, i) => ({ query: q, products: [product(i + 1, q)] })) } } } };
    });

    const oda = new OdaMcpClient("tok");
    const res = await oda.searchMany(["melk", "brød"], 6);

    expect(res.map((r) => r.map((p) => p.name))).toEqual([["melk"], ["brød"]]);
    expect(sent.map((s) => s.body.method)).toEqual(["initialize", "notifications/initialized", "tools/call"]);
    expect(sent[2].body.params).toEqual({ name: "product_search", arguments: { queries: ["melk", "brød"], size: 6 } });
    expect(sent[2].headers.Authorization).toBe("Bearer tok");
    expect(sent[2].headers["Mcp-Session-Id"]).toBe("sess-1");
  });

  it("deler opp mer enn 10 søk", async () => {
    const sent = mockOda((b) => {
      if (b.method !== "tools/call") return b.id ? { json: { jsonrpc: "2.0", id: b.id, result: {} } } : {};
      const queries = b.params!.arguments!.queries as string[];
      return { json: { jsonrpc: "2.0", id: b.id, result: { structuredContent: { result: queries.map((q) => ({ query: q, products: [] })) } } } };
    });
    const res = await new OdaMcpClient("tok").searchMany(Array.from({ length: 12 }, (_, i) => `vare ${i}`));
    expect(res).toHaveLength(12);
    expect(sent.filter((s) => s.body.method === "tools/call").map((s) => (s.body.params!.arguments!.queries as string[]).length)).toEqual([10, 2]);
  });

  it("legger i kurven med deltaer og gir lenken til kurven", async () => {
    const sent = mockOda((b) =>
      b.method === "tools/call"
        ? { json: { jsonrpc: "2.0", id: b.id, result: { structuredContent: { product_quantity_count: 3, total_gross_amount: "59.70", url: "https://oda.com/no/cart/" } } } }
        : b.id
          ? { json: { jsonrpc: "2.0", id: b.id, result: {} } }
          : {}
    );
    const cart = await new OdaMcpClient("tok").addToCart([{ productId: 5, quantity: 3 }]);
    expect(cart).toEqual({ itemCount: 3, total: "59.70", url: "https://oda.com/no/cart/" });
    expect(sent.at(-1)!.body.params).toEqual({ name: "manipulate_cart", arguments: { operations: [{ productId: 5, quantity: 3 }] } });
  });

  it("gir innloggingsfeil ved 401", async () => {
    mockOda(() => ({ status: 401 }));
    await expect(new OdaMcpClient("utløpt").cart()).rejects.toMatchObject({ kind: "auth" });
  });

  it("gir Odas feiltekst når verktøyet feiler", async () => {
    mockOda((b) =>
      b.method === "tools/call"
        ? { json: { jsonrpc: "2.0", id: b.id, result: { isError: true, content: [{ type: "text", text: "Ukjent produkt" }] } } }
        : b.id
          ? { json: { jsonrpc: "2.0", id: b.id, result: {} } }
          : {}
    );
    const err = await new OdaMcpClient("tok").addToCart([{ productId: 1, quantity: 1 }]).catch((e) => e);
    expect(err).toBeInstanceOf(OdaError);
    expect(err.message).toMatch(/Ukjent produkt/);
  });
});
