import { describe, expect, it } from "vitest";
import { cartSummary, countOrderProducts, parseKr, parseRpcResponse, searchResults, toolPayload, toProduct } from "./mcpParse";

const product = (id: number, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  description: "0,5% fett, 1 l",
  price: "21.90",
  unit_price: "21.90",
  unit_name: "kr/l",
  ...extra,
});

describe("parseKr", () => {
  it("leser punktum, komma og «kr»", () => {
    expect(parseKr("21.90")).toBe(21.9);
    expect(parseKr("21,90")).toBe(21.9);
    expect(parseKr("kr 1 021,50")).toBe(1021.5);
    expect(parseKr(12)).toBe(12);
    expect(parseKr("gratis")).toBeNull();
  });
});

describe("toProduct", () => {
  it("gjør Odas produkt om til appens", () => {
    expect(
      toProduct(product(7, "Lettmelk", { brand: "Tine", thumbnail_url: "https://x/y.jpg", availability: { is_available: false, description: "Utsolgt", code: "sold_out" } }))
    ).toEqual({
      id: 7,
      name: "Lettmelk",
      extra: "0,5% fett, 1 l",
      brand: "Tine",
      price: 21.9,
      unitPrice: "21.90 kr/l",
      available: false,
      imageUrl: "https://x/y.jpg",
    });
  });

  it("godtar ikke produkter uten id eller navn", () => {
    expect(toProduct({ name: "Uten id" })).toBeNull();
    expect(toProduct({ id: 1 })).toBeNull();
  });
});

describe("toolPayload", () => {
  it("pakker ut FastMCP sitt «result»", () => {
    expect(toolPayload({ structuredContent: { result: [1, 2] }, content: [] })).toEqual([1, 2]);
  });
  it("gir objektet når det har flere felt", () => {
    expect(toolPayload({ structuredContent: { url: "u", product_quantity_count: 3 } })).toEqual({ url: "u", product_quantity_count: 3 });
  });
  it("leser JSON i tekstblokken når structuredContent mangler", () => {
    expect(toolPayload({ content: [{ type: "text", text: '{"a":1}' }] })).toEqual({ a: 1 });
  });
  it("kaster med Odas feiltekst", () => {
    expect(() => toolPayload({ isError: true, content: [{ type: "text", text: "Ukjent produkt" }] })).toThrow("Ukjent produkt");
  });
});

describe("searchResults", () => {
  it("gir én liste per søk i samme rekkefølge", () => {
    const payload = [
      { query: "brød", has_more: false, products: [product(3, "Grovbrød")] },
      { query: "melk", has_more: true, products: [product(1, "Helmelk"), { bad: true }] },
    ];
    const res = searchResults(payload, ["melk", "brød", "ost"]);
    expect(res[0].map((p) => p.id)).toEqual([1]);
    expect(res[1].map((p) => p.id)).toEqual([3]);
    expect(res[2]).toEqual([]);
  });
});

describe("countOrderProducts", () => {
  it("teller hvor mange ordrer hvert produkt var med i", () => {
    const line = (id: number, name: string) => ({ product: product(id, name), quantity: 2, total_gross_amount: "40" });
    const payload = {
      has_more: false,
      orders: [
        { order_number: "1", products: [line(1, "Melk"), line(2, "Brød"), line(1, "Melk")] },
        { order_number: "2", products: [line(1, "Melk")] },
      ],
    };
    expect(countOrderProducts(payload)).toEqual([
      { id: 1, name: "Melk", timesBought: 2 },
      { id: 2, name: "Brød", timesBought: 1 },
    ]);
    expect(countOrderProducts(null)).toEqual([]);
  });
});

describe("cartSummary", () => {
  it("leser antall, sum og lenke", () => {
    expect(cartSummary({ product_quantity_count: 5, total_gross_amount: "312.40", url: "https://oda.com/no/cart/" })).toEqual({
      itemCount: 5,
      total: "312.40",
      url: "https://oda.com/no/cart/",
    });
    expect(cartSummary(undefined)).toEqual({ itemCount: 0, total: null, url: null });
  });
});

describe("parseRpcResponse", () => {
  it("leser vanlig JSON", () => {
    expect(parseRpcResponse('{"jsonrpc":"2.0","id":3,"result":{"ok":true}}', "application/json", 3)).toEqual({
      jsonrpc: "2.0",
      id: 3,
      result: { ok: true },
    });
  });
  it("finner svaret med riktig id i en hendelsesstrøm", () => {
    const body = 'event: message\ndata: {"jsonrpc":"2.0","method":"notifications/progress"}\n\nevent: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"x":1}}\n\n';
    expect(parseRpcResponse(body, "text/event-stream", 2)?.result).toEqual({ x: 1 });
  });
  it("gir null for noe uleselig", () => {
    expect(parseRpcResponse("<html>", "text/html", 1)).toBeNull();
  });
});
