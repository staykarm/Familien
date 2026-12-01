"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveChristmasTheme } from "@/actions/theme";
import type { ChristmasTheme } from "@/lib/season";

const OPTIONS: { value: ChristmasTheme; label: string; help: string }[] = [
  { value: "auto", label: "Automatisk", help: "1. des – 6. jan" },
  { value: "on", label: "På", help: "Alltid" },
  { value: "off", label: "Av", help: "Aldri" },
];

/** Juletema av/på i Innstillinger: snøkrystaller i bakgrunnen, lysslynge i menyen og 🎄 i logoen. */
export function ChristmasThemeSetting({ initial }: { initial: ChristmasTheme }) {
  const router = useRouter();
  const [mode, setMode] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function choose(next: ChristmasTheme) {
    const before = mode;
    setMode(next);
    start(async () => {
      const res = await saveChristmasTheme(next);
      if (!res.ok) {
        setMode(before);
        setMessage(res.message ?? "Kunne ikke lagre");
        return;
      }
      setMessage(null);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-ink-light">Diskret julepynt i appen: julefarger (rødt i stedet for oransje), snøkrystaller i bakgrunnen, en liten lysslynge i menyen og et juletre i stedet for huset i logoen (på telefon og nettbrett). Gjelder alle i familien.</p>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Juletema">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={mode === o.value}
            disabled={pending}
            onClick={() => choose(o.value)}
            className={`flex min-h-12 flex-col items-center justify-center rounded-2xl border-2 px-2 py-1 font-bold transition ${mode === o.value ? "border-primary bg-primary-soft text-primary-dark" : "border-line bg-card text-ink hover:bg-card-soft"}`}
          >
            {o.label}
            <span className="text-xs font-semibold text-ink-light">{o.help}</span>
          </button>
        ))}
      </div>
      {message && <p role="alert" className="text-sm font-semibold text-danger">{message}</p>}
    </div>
  );
}
