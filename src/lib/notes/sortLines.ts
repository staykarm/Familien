// Sortering av linjene i et notat etter kategori. Claude velger kategoriene (lib/ai/noteCategories.ts);
// her hentes linjene ut av Tiptap-dokumentet og settes sammen igjen under én overskrift per kategori.
// Ren logikk uten nettverk, så den kan testes.
import type { DocNode } from "./text";

type ListType = "bulletList" | "orderedList" | "taskList";
const LISTS = new Set<string>(["bulletList", "orderedList", "taskList"]);

export interface NoteLine {
  /** Teksten som sendes til Claude (første avsnitt i punktet). */
  text: string;
  /** Selve noden (avsnitt, listepunkt eller sjekklistepunkt med avkrysning og ev. underpunkter). */
  node: DocNode;
  /** Listen punktet sto i, eller null for et vanlig avsnitt. */
  list: ListType | null;
}

export interface SplitNote {
  /** Første linje (tittelen) blir stående øverst. */
  title: DocNode | null;
  titleText: string | null;
  lines: NoteLine[];
}

function inlineText(node: DocNode): string {
  if (node.text) return node.text;
  if (node.type === "hardBreak") return " ";
  return (node.content ?? []).map(inlineText).join("");
}

const isEmpty = (node: DocNode) => !inlineText(node).trim();

/**
 * Deler notatet i tittel og linjer. Gamle overskrifter (f.eks. fra en tidligere sortering) og tomme linjer
 * tas ikke med; de lages på nytt.
 */
export function splitNote(doc: DocNode): SplitNote {
  const blocks = (doc.content ?? []).filter((b) => b.type === "horizontalRule" || !isEmpty(b));
  let title: DocNode | null = null;
  const lines: NoteLine[] = [];
  blocks.forEach((block, i) => {
    if (i === 0 && (block.type === "paragraph" || block.type === "heading")) {
      title = block;
      return;
    }
    if (block.type === "heading" || block.type === "horizontalRule") return;
    if (block.type && LISTS.has(block.type)) {
      for (const item of block.content ?? []) {
        const first = item.content?.[0];
        const text = first ? inlineText(first).trim() : "";
        if (text || (item.content?.length ?? 0) > 1) lines.push({ text: text || "(tomt punkt)", node: item, list: block.type as ListType });
      }
      return;
    }
    lines.push({ text: inlineText(block).trim(), node: block, list: null });
  });
  return { title, titleText: title ? inlineText(title).trim() : null, lines };
}

export interface LineGroup {
  name: string;
  /** Indekser i `lines`. */
  lines: number[];
}

export const OTHER_GROUP = "Annet";

/**
 * Setter notatet sammen igjen: tittelen øverst, så én overskrift per kategori med linjene under. Linjer i samme
 * kategori som sto i samme slags liste, havner i én liste. Hver linje kommer med nøyaktig én gang; linjer
 * Claude ikke plasserte, havner under «Annet» til slutt. Tomme kategorier tas ikke med.
 */
export function buildSortedDoc(split: SplitNote, groups: LineGroup[]): DocNode {
  const used = new Set<number>();
  const ordered: { name: string; lines: number[] }[] = [];
  for (const g of groups) {
    const name = g.name.trim() || OTHER_GROUP;
    const lines: number[] = [];
    for (const i of g.lines) {
      if (!Number.isInteger(i) || i < 0 || i >= split.lines.length || used.has(i)) continue;
      used.add(i);
      lines.push(i);
    }
    const existing = ordered.find((o) => o.name.toLocaleLowerCase("nb") === name.toLocaleLowerCase("nb"));
    if (existing) existing.lines.push(...lines);
    else ordered.push({ name, lines });
  }
  const missing = split.lines.map((_, i) => i).filter((i) => !used.has(i));
  if (missing.length) {
    const other = ordered.find((o) => o.name.toLocaleLowerCase("nb") === OTHER_GROUP.toLocaleLowerCase("nb"));
    if (other) other.lines.push(...missing);
    else ordered.push({ name: OTHER_GROUP, lines: missing });
  }

  const content: DocNode[] = split.title ? [split.title] : [];
  for (const group of ordered) {
    if (!group.lines.length) continue;
    content.push({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: group.name }] });
    for (const i of group.lines) {
      const line = split.lines[i];
      if (!line.list) {
        content.push(line.node);
        continue;
      }
      const last = content[content.length - 1];
      if (last?.type === line.list) last.content = [...(last.content ?? []), line.node];
      else content.push({ type: line.list, content: [line.node] });
    }
  }
  return { type: "doc", content };
}
