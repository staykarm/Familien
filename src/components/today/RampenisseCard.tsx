"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Dagens rampenisse-tips på «I dag» (1.–24. desember, når juletemaet er på). Skjult til en voksen trykker,
 * så barna ikke ser hva som skal skje i natt.
 */
export function RampenisseCard({ day, text }: { day: number; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-3xl border-2 border-dashed border-primary/40 bg-card p-3 sm:p-4" aria-label="Rampenissen">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-10 w-full items-center gap-3 text-left">
        <span className="text-2xl" aria-hidden>
          🎅
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-bold">Rampenissen i natt</span>
          <span className="block text-sm text-ink-light">{open ? `Tips for ${day}. desember (bare for voksne)` : "For voksne: trykk for å se dagens tips"}</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-ink-light transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <p className="mt-2 rounded-2xl bg-card-soft px-3 py-2 wrap-break-word">{text}</p>}
    </section>
  );
}
