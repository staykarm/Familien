"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Gift } from "@/lib/gifts/types";
import type { Database } from "@/lib/database.types";
import { requireFamily } from "@/lib/session";
import { getDb } from "@/lib/supabase/db";
import { giftPatchSchema, newGiftSchema, type GiftPatchInput, type NewGiftInput } from "@/lib/validation/gift";

export interface GiftResult {
  ok: boolean;
  message?: string;
  gift?: Gift;
  /** Gaven slik den var før den ble slettet – til «Angre». */
  deleted?: Gift;
}

const COLUMNS = "id, member_id, recipient_name, title, note, price, bought";

type GiftRow = { id: string; member_id: string | null; recipient_name: string | null; title: string; note: string | null; price: number | null; bought: boolean };

const toGift = (r: GiftRow): Gift => ({ id: r.id, memberId: r.member_id, recipientName: r.recipient_name, title: r.title, note: r.note, price: r.price, bought: r.bought });

/**
 * Alle gavene, unntatt gaver til den som bruker appen nå («Hvem er du?»), så ingen ser sine egne gaver.
 * `hidden` er hvor mange som ble holdt skjult.
 */
export async function listGifts(): Promise<{ gifts: Gift[]; hidden: number }> {
  const session = await requireFamily();
  const db = await getDb();
  const { data } = await db.from("gifts").select(COLUMNS).order("created_at");
  const all = (data ?? []).map(toGift);
  const me = session.activeMember?.id;
  const gifts = me ? all.filter((g) => g.memberId !== me) : all;
  return { gifts, hidden: all.length - gifts.length };
}

export async function addGift(input: NewGiftInput): Promise<GiftResult> {
  const session = await requireFamily();
  const parsed = newGiftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { memberId, recipientName, title, price, note } = parsed.data;
  if (memberId && !session.members.some((m) => m.id === memberId)) return { ok: false, message: "Ukjent person" };
  const db = await getDb();
  const { data, error } = await db
    .from("gifts")
    .insert({ member_id: memberId, recipient_name: memberId ? null : recipientName, title, price: price ?? null, note: note || null })
    .select(COLUMNS)
    .single();
  if (error || !data) return { ok: false, message: "Kunne ikke lagre gaven" };
  revalidatePath("/julegaver");
  return { ok: true, gift: toGift(data) };
}

/** Legger til en person uten gaver ennå (lagres som en gave uten navn, så personen huskes). */
export async function addGiftPerson(name: string): Promise<GiftResult> {
  await requireFamily();
  const parsed = z.string().trim().min(1, "Skriv et navn").max(60, "Navnet er for langt").safeParse(name);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const db = await getDb();
  const { data, error } = await db.from("gifts").insert({ recipient_name: parsed.data, title: "" }).select(COLUMNS).single();
  if (error || !data) return { ok: false, message: "Kunne ikke lagre personen" };
  revalidatePath("/julegaver");
  return { ok: true, gift: toGift(data) };
}

/** Endrer navn, pris, notat eller «kjøpt». Lagres mens man skriver. */
export async function updateGift(input: GiftPatchInput): Promise<GiftResult> {
  await requireFamily();
  const parsed = giftPatchSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { id, title, price, note, bought } = parsed.data;
  const fields: Database["public"]["Tables"]["gifts"]["Update"] = {};
  if (title !== undefined) fields.title = title;
  if (price !== undefined) fields.price = price;
  if (note !== undefined) fields.note = note || null;
  if (bought !== undefined) {
    fields.bought = bought;
    fields.bought_at = bought ? new Date().toISOString() : null;
  }
  const db = await getDb();
  const { data, error } = await db.from("gifts").update(fields).eq("id", id).select(COLUMNS).maybeSingle();
  if (error || !data) return { ok: false, message: "Kunne ikke lagre gaven" };
  revalidatePath("/julegaver");
  return { ok: true, gift: toGift(data) };
}

export async function deleteGift(id: string): Promise<GiftResult> {
  await requireFamily();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Ugyldig gave" };
  const db = await getDb();
  const { data, error } = await db.from("gifts").delete().eq("id", id).select(COLUMNS).maybeSingle();
  if (error || !data) return { ok: false, message: "Kunne ikke slette gaven" };
  revalidatePath("/julegaver");
  return { ok: true, deleted: toGift(data) };
}

/** «Angre» etter sletting: legger gaven inn igjen slik den var. */
export async function restoreGift(gift: Gift): Promise<GiftResult> {
  const session = await requireFamily();
  if (!z.uuid().safeParse(gift.id).success) return { ok: false, message: "Ugyldig gave" };
  if (gift.memberId && !session.members.some((m) => m.id === gift.memberId)) return { ok: false, message: "Ukjent person" };
  const db = await getDb();
  const { error } = await db.from("gifts").insert({
    id: gift.id,
    member_id: gift.memberId,
    recipient_name: gift.memberId ? null : gift.recipientName,
    title: gift.title.slice(0, 200),
    note: gift.note?.slice(0, 500) ?? null,
    price: gift.price,
    bought: gift.bought,
    bought_at: gift.bought ? new Date().toISOString() : null,
  });
  if (error) return { ok: false, message: "Kunne ikke angre" };
  revalidatePath("/julegaver");
  return { ok: true, message: "Gaven er tilbake" };
}
