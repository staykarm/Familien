import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";
import { buttonSecondary, card } from "@/components/ui/styles";
import { AUTH_ENABLED } from "@/lib/env";
import { WeatherLocationForm } from "@/components/weather/WeatherLocationForm";
import { requireFamily } from "@/lib/session";
import { getWeatherLocation } from "@/lib/weather/service";
import { OdaSettings } from "@/components/settings/OdaSettings";
import { odaStatus } from "@/lib/oda/session";
import { OutlookSettings } from "@/components/settings/OutlookSettings";
import { getOutlookStatus } from "@/actions/outlook";
import { listPushDevices } from "@/actions/push";
import { PushSettings } from "@/components/settings/PushSettings";
import { loadFamilyUi } from "@/lib/familyUi";
import { pushPublicKey } from "@/lib/push/send";
import { getLockSettings } from "@/actions/lock";
import { LockSettings } from "@/components/settings/LockSettings";
import { ChristmasThemeSetting } from "@/components/settings/ChristmasThemeSetting";
import { loadChristmasTheme } from "@/actions/theme";

export const metadata = { title: "Innstillinger – Familien" };
// Første synk med Outlook kjører i bakgrunnen etter at kalenderen er valgt, og kan ta litt tid.
export const maxDuration = 300;

export default async function SettingsPage({ searchParams }: PageProps<"/innstillinger">) {
  const session = await requireFamily();
  const [weatherLocation, oda, outlook, params, publicKey, devices, { members }, lock, christmas] = await Promise.all([
    getWeatherLocation(),
    odaStatus(),
    getOutlookStatus(),
    searchParams,
    pushPublicKey(),
    listPushDevices(),
    loadFamilyUi(session),
    AUTH_ENABLED ? null : getLockSettings(),
    loadChristmasTheme(),
  ]);
  const outlookReturn = typeof params.outlook === "string" ? params.outlook : null;
  const odaReturn = typeof params.oda === "string" ? params.oda : null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-bold sm:text-2xl lg:text-3xl">Innstillinger</h1>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="font-display text-lg font-bold">Konto</h2>
        {AUTH_ENABLED ? (
          <p className="text-ink-light">
            Innlogget som <strong className="text-ink">{session.displayName ?? session.email}</strong>
            {session.role === "shared" ? " (familiebruker)" : ""}
          </p>
        ) : (
          <p className="text-ink-light">Appen er låst med en felles kode (se «Lås» under).</p>
        )}
        <p className="text-ink-light">
          Bruker appen nå: <strong className="text-ink">{session.activeMember?.name ?? "ikke valgt"}</strong>
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/hvem-er-jeg" className={buttonSecondary}>
            Bytt person
          </Link>
          {AUTH_ENABLED && <LogoutButton />}
        </div>
      </section>

      {lock && (
        <section id="las" className={`${card} flex flex-col gap-3`}>
          <h2 className="font-display text-lg font-bold">🔒 Lås</h2>
          <LockSettings initial={lock} />
        </section>
      )}

      <section id="juletema" className={`${card} flex flex-col gap-3`}>
        <h2 className="font-display text-lg font-bold">🎄 Juletema</h2>
        <ChristmasThemeSetting initial={christmas} />
      </section>

      <section id="varsler" className={`${card} flex flex-col gap-3`}>
        <h2 className="font-display text-lg font-bold">🔔 Varsler</h2>
        <PushSettings
          publicKey={publicKey}
          members={members}
          devices={devices}
          activeMemberId={session.activeMember?.id ?? null}
        />
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="font-display text-lg font-bold">Sted for værvarsel</h2>
        <WeatherLocationForm current={weatherLocation} />
      </section>

      <section id="oda" className={`${card} flex flex-col gap-3`}>
        <h2 className="font-display text-lg font-bold">🛒 Oda</h2>
        <OdaSettings initial={oda} returnStatus={odaReturn} />
      </section>

      <section id="outlook" className={`${card} flex flex-col gap-3`}>
        <h2 className="font-display text-lg font-bold">📅 Outlook-kalender</h2>
        <OutlookSettings initial={outlook} returnStatus={outlookReturn} />
      </section>
    </div>
  );
}
