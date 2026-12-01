import { describe, expect, it } from "vitest";
import { christmasThemeActive, isChristmasSeason, readChristmasTheme } from "./season";

describe("isChristmasSeason", () => {
  it("1. desember til 6. januar i Oslo", () => {
    expect(isChristmasSeason(new Date("2026-11-30T22:59:00Z"))).toBe(false); // 23:59 30. nov i Oslo
    expect(isChristmasSeason(new Date("2026-11-30T23:00:00Z"))).toBe(true); // 00:00 1. des i Oslo
    expect(isChristmasSeason(new Date("2027-01-06T12:00:00Z"))).toBe(true);
    expect(isChristmasSeason(new Date("2027-01-06T23:00:00Z"))).toBe(false); // 7. jan i Oslo
    expect(isChristmasSeason(new Date("2026-07-01T12:00:00Z"))).toBe(false);
  });
});

describe("christmasThemeActive", () => {
  const juli = new Date("2026-07-01T12:00:00Z");
  const des = new Date("2026-12-10T12:00:00Z");
  it("følger valget", () => {
    expect(christmasThemeActive("auto", des)).toBe(true);
    expect(christmasThemeActive("auto", juli)).toBe(false);
    expect(christmasThemeActive("on", juli)).toBe(true);
    expect(christmasThemeActive("off", des)).toBe(false);
  });
  it("ukjent valg blir automatisk", () => {
    expect(readChristmasTheme(null)).toBe("auto");
    expect(readChristmasTheme("on")).toBe("on");
    expect(readChristmasTheme("tull")).toBe("auto");
  });
});
