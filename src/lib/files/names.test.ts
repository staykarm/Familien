import { describe, expect, it } from "vitest";
import { guessMime, safeName, sniffImageType, storagePath } from "./names";

describe("filnavn", () => {
  it("lager trygge navn og beholder endelsen", () => {
    expect(safeName("Skjermbilde 2026-10-14 kl. 08.15.png")).toBe("Skjermbilde_2026-10-14_kl._08.15.png");
  });

  it("lagringssti har måned og unik id", () => {
    expect(storagePath("a.png", new Date("2026-10-14T08:00:00Z"))).toMatch(/^2026-10\/[0-9a-f-]{36}-a\.png$/);
  });

  it("gjetter filtype fra endelsen", () => {
    expect(guessMime("IMG_0001.JPG")).toBe("image/jpeg");
    expect(guessMime("brev.docx")).toContain("wordprocessingml");
    expect(guessMime("ukjent.heic")).toBe("");
  });
});

describe("sniffImageType", () => {
  const bytes = (...b: (number | string)[]) =>
    Uint8Array.from(b.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x])));

  it("kjenner igjen bildet ut fra innholdet, ikke navnet", () => {
    expect(sniffImageType(bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffImageType(bytes("GIF89a"))).toBe("image/gif");
    expect(sniffImageType(bytes("RIFF", 0, 0, 0, 0, "WEBP"))).toBe("image/webp");
  });

  it("gir null for alt annet", () => {
    expect(sniffImageType(bytes("%PDF-1.7"))).toBeNull();
    expect(sniffImageType(bytes("Hei"))).toBeNull();
    expect(sniffImageType(new Uint8Array())).toBeNull();
  });
});
