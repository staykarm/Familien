import { describe, expect, it } from "vitest";
import { buildSortedDoc, splitNote } from "./sortLines";
import type { DocNode } from "./text";

const p = (text: string): DocNode => ({ type: "paragraph", content: [{ type: "text", text }] });
const task = (text: string, checked = false): DocNode => ({ type: "taskItem", attrs: { checked }, content: [p(text)] });
const li = (text: string): DocNode => ({ type: "listItem", content: [p(text)] });

const doc: DocNode = {
  type: "doc",
  content: [
    p("Pakkeliste hytta"),
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Gammel overskrift" }] },
    { type: "taskList", content: [task("Ullsokker", true), task("Tannbørste"), task("Skiboots")] },
    p(""),
    { type: "bulletList", content: [li("Sjampo")] },
    p("Husk å skru av varmen"),
  ],
};

describe("splitNote", () => {
  it("holder tittelen for seg og gjør hvert punkt til én linje", () => {
    const split = splitNote(doc);
    expect(split.title).toEqual(p("Pakkeliste hytta"));
    expect(split.titleText).toBe("Pakkeliste hytta");
    expect(split.lines.map((l) => [l.text, l.list])).toEqual([
      ["Ullsokker", "taskList"],
      ["Tannbørste", "taskList"],
      ["Skiboots", "taskList"],
      ["Sjampo", "bulletList"],
      ["Husk å skru av varmen", null],
    ]);
  });
});

describe("buildSortedDoc", () => {
  it("lager én overskrift per kategori og beholder avkrysningen", () => {
    const split = splitNote(doc);
    const sorted = buildSortedDoc(split, [
      { name: "Klær", lines: [0, 2] },
      { name: "Toalettsaker", lines: [1, 3] },
    ]);
    expect(sorted.content?.map((n) => n.type)).toEqual([
      "paragraph",
      "heading",
      "taskList",
      "heading",
      "taskList",
      "bulletList",
      "heading",
      "paragraph",
    ]);
    expect(sorted.content?.[1].content?.[0].text).toBe("Klær");
    expect(sorted.content?.[2].content).toEqual([task("Ullsokker", true), task("Skiboots")]);
    // Linjen Claude ikke plasserte, havner under «Annet».
    expect(sorted.content?.[6].content?.[0].text).toBe("Annet");
  });

  it("tar hver linje med nøyaktig én gang, også når Claude gjentar eller finner på indekser", () => {
    const split = splitNote(doc);
    const sorted = buildSortedDoc(split, [
      { name: "A", lines: [0, 0, 1, 99, -1] },
      { name: "a", lines: [1, 2] },
      { name: "Tom", lines: [] },
      { name: "Annet", lines: [3, 4] },
    ]);
    const texts = JSON.stringify(sorted).match(/"text":"[^"]+"/g)!;
    for (const t of ["Ullsokker", "Tannbørste", "Skiboots", "Sjampo", "Husk å skru av varmen"]) {
      expect(texts.filter((x) => x === `"text":"${t}"`)).toHaveLength(1);
    }
    expect(texts).not.toContain('"text":"Tom"');
    expect(texts.filter((x) => x === '"text":"A"')).toHaveLength(1);
  });
});
