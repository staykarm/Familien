"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { disconnectOda } from "@/actions/oda";
import { buttonGhost, buttonPrimary } from "@/components/ui/styles";
import type { OdaStatus } from "@/lib/oda/session";

const dateTime = new Intl.DateTimeFormat("nb-NO", { timeZone: "Europe/Oslo", dateStyle: "medium", timeStyle: "short" });

// Svar fra innloggingen hos Oda (?oda=… på Innstillinger).
const RETURN_MESSAGES: Record<string, string> = {
  koblet: "Koblet til Oda 🎉",
  avbrutt: "Innloggingen hos Oda ble avbrutt.",
  ugyldig: "Innloggingen hos Oda var ugyldig. Prøv igjen.",
  feil: "Noe gikk galt under innloggingen hos Oda. Prøv igjen.",
  "mangler-nokkel": "TOKEN_ENCRYPTION_KEY mangler i Vercel – se README.",
};

/**
 * Kobler familiens Oda-konto til appen, én gang for alle, via Odas egen innlogging (OAuth). Appen ser aldri
 * passordet. Familien virker med Oda, men er ikke laget av Oda.
 */
export function OdaSettings({ initial, returnStatus }: { initial: OdaStatus; returnStatus: string | null }) {
  const [status, setStatus] = useState(initial);
  const [message, setMessage] = useState<string | null>(returnStatus ? (RETURN_MESSAGES[returnStatus] ?? null) : null);
  const [pending, start] = useTransition();

  function disconnect() {
    setMessage(null);
    start(async () => {
      const res = await disconnectOda();
      setMessage(res.message ?? null);
      if (res.ok) setStatus({ connected: false, connectedAt: null, lastUsedAt: null });
    });
  }

  if (status.connected) {
    return (
      <div className="flex flex-col gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 size={22} className="shrink-0 text-emerald-600" aria-hidden />
          Koblet til Oda
        </p>
        <p className="text-sm text-ink-light">
          Via Odas egen innlogging. Appen kan søke, se tidligere bestillinger og legge varer i handlekurven, men aldri
          bestille eller betale.
          {status.connectedAt && ` Koblet til ${dateTime.format(new Date(status.connectedAt))}.`}
          {status.lastUsedAt && ` Sist brukt ${dateTime.format(new Date(status.lastUsedAt))}.`}
        </p>
        {message && <p className="text-sm font-semibold">{message}</p>}
        <div className="flex flex-wrap gap-2">
          <button className={`${buttonGhost} text-danger`} disabled={pending} onClick={disconnect}>
            Koble fra Oda
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-ink-light">
        Logg inn hos Oda én gang, så kan hele familien sende handlelisten dit. Du logger inn på oda.com, og appen ser
        aldri passordet. Appen legger bare varer i handlekurven – den bestiller aldri.
      </p>
      {message && <p className="text-sm font-semibold">{message}</p>}
      {/* Vanlig lenke (ikke klientnavigasjon): ruten sender videre til Oda. */}
      <a href="/api/oda/connect" className={`${buttonPrimary} self-start`}>
        Koble til Oda
      </a>
      <p className="text-xs text-ink-light">Familien virker med Oda, men er ikke laget av Oda.</p>
    </div>
  );
}
