// Rampenissen: ett tips per dag fra 1. til 24. desember, til de voksne. Vises på «I dag» når juletemaet er på,
// skjult bak et trykk så barna ikke ser det. Alt skal kunne gjøres med ting man har hjemme, på fem minutter.

import { DateTime } from "luxon";
import { TIME_ZONE } from "@/lib/time";

export const RAMPENISSE_TIPS: string[] = [
  "Pakk inn barnas tannbørster i gavepapir med en lapp: «Ingen tannpuss før dere har åpnet!»",
  "Lag nissespor med mel fra peisen eller ytterdøra og fram til kjøleskapet.",
  "Gi kosedyrene en sokkekrig: legg dem i en ring med sammenrullede sokker rundt seg.",
  "Fyll badekaret med alle bamsene, som om de har tatt et skumbad.",
  "Bytt melk med «nissemelk»: et par dråper grønn konditorfarge i kartongen.",
  "Bygg en liten hytte av puter på stuegulvet med en nisselue på toppen og en lapp: «Lånt for natta».",
  "Teip alle skuffene på kjøkkenet igjen med tape, og legg igjen et lite nissespor.",
  "Snu alle bildene i gangen opp ned.",
  "La nissen «fiske» i vasken: en hyssing med en binders, og godteri som fangst.",
  "Gi banan-ansikter: tegn smilefjes på bananene i fruktskåla.",
  "Legg toalettpapir som julepynt rundt juletreet eller over en dørkarm.",
  "Sett en Lego-figur eller et kosedyr i kjøleskapet med en lapp: «For varmt i senga i natt».",
  "Lag snø av sukker eller mel på kjøkkenbenken, og skriv barnas navn i den.",
  "Bytt plass på skoene til alle i familien, og la nissens egne små sko stå igjen.",
  "Pynt med post-it-lapper: et stort hjerte eller juletre på speilet på badet.",
  "Legg en nissehilsen med «hemmelig kode» (enkle bokstaver byttet med tall) som barna må knekke.",
  "Lag et lite rampenisse-bål av klosser og en lommelykt med rødt papir rundt.",
  "La kosedyrene ha frokost: dekk et lite bord med kopper og en kjeks hver.",
  "Gjem frokostskjeene og legg igjen et kart over hvor de er.",
  "Fyll ett par av skoene med popcorn eller små pakker.",
  "Lag en nissebrevkasse av en skoeske, og legg igjen et brev der nissen spør hva barna ønsker seg mest.",
  "Henge sokker «til tørk» i en hyssing tvers over stua, hver med et lite godteri.",
  "Pakk inn døra til barnerommet i gavepapir, så de må bryte seg ut om morgenen.",
  "Lillejulaften: legg igjen et takkebrev fra nissen med glitter, og si at han kommer tilbake neste år.",
];

/** Dagens tips (1.–24. desember, Oslo-tid), ellers null. */
export function rampenisseTip(now: Date = new Date()): { day: number; text: string } | null {
  const d = DateTime.fromJSDate(now).setZone(TIME_ZONE);
  if (d.month !== 12 || d.day > 24) return null;
  return { day: d.day, text: RAMPENISSE_TIPS[d.day - 1] };
}

/** Nedtelling til julaften (24. desember, Oslo-tid): «23 dager til julaften», «I morgen er det julaften!» osv. */
export function christmasGreeting(now: Date = new Date()): string {
  const d = DateTime.fromJSDate(now).setZone(TIME_ZONE).startOf("day");
  const eve = d.set({ month: 12, day: 24 });
  if (d.month === 12 && d.day < 24) {
    const days = Math.round(eve.diff(d, "days").days);
    return days === 1 ? "I morgen er det julaften!" : `${days} dager til julaften`;
  }
  if (d.month === 12 && d.day === 24) return "God jul! I dag er det julaften";
  if (d.month === 12 && d.day < 31) return "God jul!";
  return "Godt nytt år!";
}
