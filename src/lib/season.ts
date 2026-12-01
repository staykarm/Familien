// Juletema: diskret pynt i appen (snøkrystaller i bakgrunnen, lysslynge i menyen, 🎄 i logoen).
// Valget står i Innstillinger («Juletema»): automatisk (1. desember – 6. januar, Oslo-tid), alltid på eller av.
// Lagres i `settings` (`christmas_theme`). Stilene ligger i globals.css under `[data-season="jul"]`.

import { DateTime } from "luxon";
import { z } from "zod";
import { TIME_ZONE } from "@/lib/time";

export const CHRISTMAS_THEME_KEY = "christmas_theme";
export const christmasThemeSchema = z.enum(["auto", "on", "off"]);
export type ChristmasTheme = z.infer<typeof christmasThemeSchema>;

export function isChristmasSeason(now: Date = new Date()): boolean {
  const d = DateTime.fromJSDate(now).setZone(TIME_ZONE);
  return d.month === 12 || (d.month === 1 && d.day <= 6);
}

/** Skal juletemaet vises nå? */
export function christmasThemeActive(mode: ChristmasTheme, now: Date = new Date()): boolean {
  return mode === "on" || (mode === "auto" && isChristmasSeason(now));
}

export function readChristmasTheme(raw: unknown): ChristmasTheme {
  const parsed = christmasThemeSchema.safeParse(raw);
  return parsed.success ? parsed.data : "auto";
}
