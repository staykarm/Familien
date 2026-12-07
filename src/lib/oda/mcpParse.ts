// Gjør svarene fra Odas MCP-server om til appens typer. Ren logikk uten nettverk, så den kan testes.
import type { CartSummary, OdaProduct } from "./types";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** «21.90», «21,90» eller «kr 1 021,90» → 21.9 / 1021.9. */
export function parseKr(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const cleaned = v.replace(/\s|kr/gi, "").replace(",", ".");
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function toProduct(p: unknown): OdaProduct | null {
  if (!isObj(p) || typeof p.id !== "number" || !str(p.name)) return null;
  const availability = isObj(p.availability) ? p.availability : null;
  const unitPrice = str(p.unit_price);
  const unitName = str(p.unit_name);
  return {
    id: p.id,
    name: str(p.name)!,
    extra: str(p.description) ?? "",
    brand: str(p.brand),
    price: parseKr(p.price),
    unitPrice: unitPrice ? [unitPrice, unitName].filter(Boolean).join(" ") : null,
    available: availability ? availability.is_available !== false : true,
    imageUrl: str(p.thumbnail_url),
  };
}

const products = (list: unknown): OdaProduct[] =>
  Array.isArray(list) ? list.map(toProduct).filter((p): p is OdaProduct => !!p) : [];

/**
 * Henter dataene ut av et `tools/call`-svar: `structuredContent` (FastMCP pakker lister inn i `result`)
 * eller JSON i første tekstblokk. Kaster med Odas egen feiltekst når verktøyet feilet.
 */
export function toolPayload(result: unknown): unknown {
  if (!isObj(result)) throw new Error("Tomt svar fra Oda");
  const text = Array.isArray(result.content)
    ? result.content.map((c) => (isObj(c) && typeof c.text === "string" ? c.text : "")).join("\n").trim()
    : "";
  if (result.isError) throw new Error(text || "Oda svarte med en feil");
  if (isObj(result.structuredContent)) {
    const sc = result.structuredContent;
    return Object.keys(sc).length === 1 && "result" in sc ? sc.result : sc;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** product_search: én liste per søk, i samme rekkefølge som søkene. */
export function searchResults(payload: unknown, queries: string[]): OdaProduct[][] {
  const groups = Array.isArray(payload) ? payload.filter(isObj) : [];
  return queries.map((q, i) => {
    const g = groups.find((x) => x.query === q) ?? groups[i];
    return g ? products(g.products) : [];
  });
}

/** get_orders: hvor mange av ordrene hvert produkt var med i, mest kjøpt først. */
export function countOrderProducts(payload: unknown): { id: number; name: string; timesBought: number }[] {
  const orders = isObj(payload) && Array.isArray(payload.orders) ? payload.orders.filter(isObj) : [];
  const counts = new Map<number, { id: number; name: string; timesBought: number }>();
  for (const order of orders) {
    const seen = new Set<number>();
    for (const line of Array.isArray(order.products) ? order.products : []) {
      const p = toProduct(isObj(line) ? line.product : null);
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      const c = counts.get(p.id) ?? { id: p.id, name: p.name, timesBought: 0 };
      c.timesBought++;
      counts.set(p.id, c);
    }
  }
  return [...counts.values()].sort((a, b) => b.timesBought - a.timesBought || a.name.localeCompare(b.name, "nb"));
}

/** get_cart / manipulate_cart. */
export function cartSummary(payload: unknown): CartSummary {
  const c = isObj(payload) ? payload : {};
  return {
    itemCount: typeof c.product_quantity_count === "number" ? c.product_quantity_count : 0,
    total: str(c.total_gross_amount),
    url: str(c.url),
  };
}

/**
 * Leser et JSON-RPC-svar. MCP-serveren kan svare med vanlig JSON eller som en hendelsesstrøm (SSE);
 * da er svaret `data:`-linjen med riktig id.
 */
export function parseRpcResponse(body: string, contentType: string | null, id: number): Obj | null {
  const messages: unknown[] = [];
  if ((contentType ?? "").includes("text/event-stream")) {
    for (const event of body.split(/\r?\n\r?\n/)) {
      const data = event
        .split(/\r?\n/)
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trimStart())
        .join("\n");
      if (!data) continue;
      try {
        messages.push(JSON.parse(data));
      } catch {
        // Ikke JSON – hoppes over.
      }
    }
  } else if (body.trim()) {
    try {
      const parsed = JSON.parse(body);
      messages.push(...(Array.isArray(parsed) ? parsed : [parsed]));
    } catch {
      return null;
    }
  }
  return (messages.find((m) => isObj(m) && m.id === id) as Obj | undefined) ?? null;
}
