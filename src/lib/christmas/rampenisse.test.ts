import { describe, expect, it } from "vitest";
import { christmasGreeting, RAMPENISSE_TIPS, rampenisseTip } from "./rampenisse";

describe("rampenisseTip", () => {
  it("har ett tips per dag 1.–24. desember", () => {
    expect(RAMPENISSE_TIPS).toHaveLength(24);
    expect(rampenisseTip(new Date("2026-11-30T23:30:00Z"))?.day).toBe(1); // 00:30 1. des i Oslo
    expect(rampenisseTip(new Date("2026-12-24T12:00:00Z"))?.day).toBe(24);
  });
  it("ingen tips utenom", () => {
    expect(rampenisseTip(new Date("2026-12-25T12:00:00Z"))).toBeNull();
    expect(rampenisseTip(new Date("2026-11-15T12:00:00Z"))).toBeNull();
  });
});

describe("christmasGreeting", () => {
  it("teller ned og hilser", () => {
    expect(christmasGreeting(new Date("2026-12-01T09:00:00Z"))).toBe("23 dager til julaften");
    expect(christmasGreeting(new Date("2026-12-23T09:00:00Z"))).toBe("I morgen er det julaften!");
    expect(christmasGreeting(new Date("2026-12-24T09:00:00Z"))).toBe("God jul! I dag er det julaften");
    expect(christmasGreeting(new Date("2026-12-27T09:00:00Z"))).toBe("God jul!");
    expect(christmasGreeting(new Date("2027-01-02T09:00:00Z"))).toBe("Godt nytt år!");
  });
});
