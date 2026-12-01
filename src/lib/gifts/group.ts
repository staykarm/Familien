// Julegavene gruppert per mottaker, med summer. Rene funksjoner, så de kan testes.

import type { Gift } from "./types";

export interface Recipient {
  /** «m:<id>» for et familiemedlem, «n:<navn>» for andre. */
  key: string;
  memberId: string | null;
  name: string;
  gifts: Gift[];
  bought: number;
  /** Sum av prisene (kr), og hvor mye av det som er kjøpt. */
  total: number;
  boughtTotal: number;
}

export const recipientKey = (g: Pick<Gift, "memberId" | "recipientName">) =>
  g.memberId ? `m:${g.memberId}` : `n:${(g.recipientName ?? "").trim().toLowerCase()}`;

/**
 * Én gruppe per mottaker: familiemedlemmene i familiens rekkefølge (også de uten gaver ennå), så andre
 * personer alfabetisk. `extraNames` er personer som er lagt til, men ikke har fått gaver ennå. Gaver uten navn
 * (plassholdere for personer uten gaveideer) holder bare på personen og telles ikke.
 */
export function groupGifts(gifts: Gift[], members: { id: string; name: string }[], extraNames: string[] = []): Recipient[] {
  const groups = new Map<string, Recipient>();
  const make = (key: string, memberId: string | null, name: string): Recipient => ({ key, memberId, name, gifts: [], bought: 0, total: 0, boughtTotal: 0 });
  for (const m of members) groups.set(`m:${m.id}`, make(`m:${m.id}`, m.id, m.name));
  const others = new Map<string, Recipient>();
  for (const n of extraNames) {
    const key = `n:${n.trim().toLowerCase()}`;
    if (n.trim() && !others.has(key)) others.set(key, make(key, null, n.trim()));
  }
  for (const g of gifts) {
    const key = recipientKey(g);
    let r = groups.get(key) ?? others.get(key);
    if (!r) {
      if (g.memberId) continue; // Medlem som ikke finnes lenger.
      r = make(key, null, (g.recipientName ?? "").trim());
      others.set(key, r);
    }
    // En gave uten navn er bare en «plassholder» som holder på personen (lagt til uten gaveideer ennå).
    if (!g.title.trim()) continue;
    r.gifts.push(g);
    if (g.bought) r.bought++;
    r.total += g.price ?? 0;
    if (g.bought) r.boughtTotal += g.price ?? 0;
  }
  return [...groups.values(), ...[...others.values()].sort((a, b) => a.name.localeCompare(b.name, "nb"))];
}

/** Summen for alle: antall gaver, kjøpte, og kroner. */
export function giftTotals(recipients: Recipient[]) {
  return recipients.reduce(
    (t, r) => ({ count: t.count + r.gifts.length, bought: t.bought + r.bought, total: t.total + r.total, boughtTotal: t.boughtTotal + r.boughtTotal }),
    { count: 0, bought: 0, total: 0, boughtTotal: 0 }
  );
}

/** «1 450 kr» */
export const kroner = (n: number) => `${n.toLocaleString("nb-NO")} kr`;
