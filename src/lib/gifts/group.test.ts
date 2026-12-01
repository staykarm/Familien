import { describe, expect, it } from "vitest";
import { giftTotals, groupGifts, kroner } from "./group";
import type { Gift } from "./types";

const g = (over: Partial<Gift>): Gift => ({ id: Math.random().toString(), memberId: null, recipientName: null, title: "Gave", note: null, price: null, bought: false, ...over });
const members = [{ id: "olav", name: "Olav" }, { id: "edvard", name: "Edvard" }];

describe("groupGifts", () => {
  it("har med alle i familien, så andre alfabetisk", () => {
    const r = groupGifts([g({ recipientName: "Farmor" }), g({ recipientName: "bestemor" }), g({ memberId: "edvard" })], members, ["Tante Kari"]);
    expect(r.map((x) => x.name)).toEqual(["Olav", "Edvard", "bestemor", "Farmor", "Tante Kari"]);
    expect(r[0].gifts).toHaveLength(0);
  });
  it("samler samme navn uansett store og små bokstaver", () => {
    const r = groupGifts([g({ recipientName: "Farmor" }), g({ recipientName: "farmor " })], members);
    expect(r.filter((x) => !x.memberId)).toHaveLength(1);
  });
  it("en gave uten navn holder bare på personen", () => {
    const r = groupGifts([g({ recipientName: "Håkon", title: "" })], members);
    expect(r.at(-1)).toMatchObject({ name: "Håkon", gifts: [] });
    expect(giftTotals(r).count).toBe(0);
  });
  it("summerer antall og kroner", () => {
    const r = groupGifts([g({ memberId: "olav", price: 500, bought: true }), g({ memberId: "olav", price: 300 }), g({ memberId: "olav" })], members);
    expect(r[0]).toMatchObject({ bought: 1, total: 800, boughtTotal: 500 });
    expect(giftTotals(r)).toEqual({ count: 3, bought: 1, total: 800, boughtTotal: 500 });
  });
});

it("kroner", () => {
  expect(kroner(1450).replace(/\s/g, " ")).toBe("1 450 kr");
});
