import "server-only";
import { cartSummary, countOrderProducts, parseRpcResponse, searchResults, toolPayload } from "./mcpParse";
import { ODA_MCP_URL, OdaError, type CartSummary, type OdaApi, type OdaProduct } from "./types";
const PROTOCOL_VERSION = "2025-06-18";
const MAX_QUERIES_PER_CALL = 10;

/**
 * Klient mot Odas offisielle MCP-server (Streamable HTTP, JSON-RPC). Familien er en vanlig MCP-klient:
 * den søker, ser på ordrehistorikken og legger varer i handlekurven. Betaling og bestilling finnes ikke i MCP.
 */
export class OdaMcpClient implements OdaApi {
  private sessionId: string | null = null;
  private initialized = false;
  private nextId = 1;

  constructor(private readonly accessToken: string) {}

  private async post(message: object): Promise<Response> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (this.initialized) headers["MCP-Protocol-Version"] = PROTOCOL_VERSION;
    if (this.sessionId) headers["Mcp-Session-Id"] = this.sessionId;
    let res: Response;
    try {
      res = await fetch(ODA_MCP_URL, {
        method: "POST",
        headers,
        body: JSON.stringify(message),
        cache: "no-store",
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new OdaError("Får ikke kontakt med Oda akkurat nå.", "network");
    }
    if (res.status === 401 || res.status === 403) {
      throw new OdaError("Oda-innloggingen har gått ut. Koble til Oda på nytt under Innstillinger.", "auth");
    }
    if (res.status === 429) throw new OdaError("Oda ber oss vente litt. Prøv igjen om et øyeblikk.", "network");
    if (res.status >= 500) throw new OdaError("Oda er opptatt akkurat nå. Prøv igjen om litt.", "network");
    const sid = res.headers.get("mcp-session-id");
    if (sid) this.sessionId = sid;
    return res;
  }

  private async rpc(method: string, params: object): Promise<unknown> {
    const id = this.nextId++;
    const res = await this.post({ jsonrpc: "2.0", id, method, params });
    if (!res.ok) throw new OdaError(`Oda svarte med en feil (${res.status}).`);
    const msg = parseRpcResponse(await res.text(), res.headers.get("content-type"), id);
    if (!msg) throw new OdaError("Forstod ikke svaret fra Oda.");
    if (msg.error) {
      const e = msg.error as { message?: string };
      throw new OdaError(`Oda: ${e.message ?? "ukjent feil"}`);
    }
    return msg.result;
  }

  private async init(): Promise<void> {
    if (this.initialized) return;
    await this.rpc("initialize", {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "Familien", version: "1.0" },
    });
    this.initialized = true;
    // Varselet har ingen id og får ikke noe svar å lese.
    await this.post({ jsonrpc: "2.0", method: "notifications/initialized" });
  }

  async callTool(name: string, args: object): Promise<unknown> {
    await this.init();
    const result = await this.rpc("tools/call", { name, arguments: args });
    try {
      return toolPayload(result);
    } catch (e) {
      throw new OdaError(`Oda: ${e instanceof Error ? e.message : "ukjent feil"}`);
    }
  }

  async searchMany(queries: string[], limit = 6): Promise<OdaProduct[][]> {
    const out: OdaProduct[][] = [];
    for (let i = 0; i < queries.length; i += MAX_QUERIES_PER_CALL) {
      const chunk = queries.slice(i, i + MAX_QUERIES_PER_CALL);
      const payload = await this.callTool("product_search", { queries: chunk, size: Math.min(Math.max(limit, 1), 20) });
      out.push(...searchResults(payload, chunk));
    }
    return out;
  }

  async search(query: string, limit = 8): Promise<OdaProduct[]> {
    return (await this.searchMany([query], limit))[0] ?? [];
  }

  /** Produkter familien kjøper ofte, fra de siste ordrene. Brukes som hint til agenten. */
  async frequentProducts(): Promise<{ id: number; name: string; timesBought: number }[]> {
    return countOrderProducts(await this.callTool("get_orders", { page: 1, size: 10 }));
  }

  /** Legger varer i handlekurven. quantity er en økning (Oda bruker deltaer), aldri en bestilling. */
  async addToCart(items: { productId: number; quantity: number }[]): Promise<CartSummary> {
    const operations = items.map((i) => ({ productId: i.productId, quantity: i.quantity }));
    return cartSummary(await this.callTool("manipulate_cart", { operations }));
  }

  async cart(): Promise<CartSummary> {
    return cartSummary(await this.callTool("get_cart", {}));
  }
}
