"use server";

import { revalidatePath } from "next/cache";
import type { Json } from "@/lib/database.types";
import { CHRISTMAS_THEME_KEY, christmasThemeSchema, readChristmasTheme, type ChristmasTheme } from "@/lib/season";
import { requireFamily } from "@/lib/session";
import { getDb } from "@/lib/supabase/db";

/** Juletema: «auto» (1. des – 6. jan), «on» eller «off». Uten lagret valg: «auto». */
export async function loadChristmasTheme(): Promise<ChristmasTheme> {
  await requireFamily();
  const db = await getDb();
  const { data } = await db.from("settings").select("value").eq("key", CHRISTMAS_THEME_KEY).maybeSingle();
  return readChristmasTheme(data?.value);
}

export async function saveChristmasTheme(mode: ChristmasTheme): Promise<{ ok: boolean; message?: string }> {
  await requireFamily();
  const parsed = christmasThemeSchema.safeParse(mode);
  if (!parsed.success) return { ok: false, message: "Ugyldig valg" };
  const db = await getDb();
  const { error } = await db.from("settings").upsert({ key: CHRISTMAS_THEME_KEY, value: parsed.data as unknown as Json });
  if (error) return { ok: false, message: "Kunne ikke lagre" };
  revalidatePath("/", "layout");
  return { ok: true };
}
