"use server";

import { z } from "zod";
import { broadcastChange, SHOPPING_TOPIC } from "@/lib/realtime";
import { disconnectOdaSession, odaStatus, withOda } from "@/lib/oda/session";
import { OdaError } from "@/lib/oda/types";
import { requireFamily } from "@/lib/session";
import { getDb } from "@/lib/supabase/db";

export interface OdaResult {
  ok: boolean;
  message?: string;
  needsLogin?: boolean;
}

export async function getOdaStatus() {
  await requireFamily();
  return odaStatus();
}

/** Kobler fra Oda: trekker tilbake tilgangen hos Oda og sletter tokenene. */
export async function disconnectOda(): Promise<OdaResult> {
  await requireFamily();
  await disconnectOdaSession();
  return { ok: true, message: "Koblet fra Oda" };
}

const addSchema = z.object({
  lines: z
    .array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(1).max(50) }))
    .min(1, "Velg minst én vare")
    .max(150),
  checkItemIds: z.array(z.uuid()).max(300),
});

/**
 * Legger de godkjente varene i Oda-handlekurven – aldri en bestilling. Familien ser over og betaler i Oda.
 * Valgfritt: huker av de tilsvarende varene på handlelisten.
 */
export async function addToOdaCart(
  input: z.input<typeof addSchema>
): Promise<OdaResult & { itemCount?: number; total?: string | null; cartUrl?: string | null }> {
  await requireFamily();
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  try {
    // Samme produkt flere ganger slås sammen.
    const merged = new Map<number, number>();
    for (const l of parsed.data.lines) merged.set(l.productId, (merged.get(l.productId) ?? 0) + l.quantity);
    const cart = await withOda((oda) => oda.addToCart([...merged].map(([productId, quantity]) => ({ productId, quantity }))));

    if (parsed.data.checkItemIds.length) {
      const db = await getDb();
      await db
        .from("shopping_items")
        .update({ checked: true, checked_at: new Date().toISOString() })
        .in("id", parsed.data.checkItemIds);
      await broadcastChange(SHOPPING_TOPIC);
    }
    return {
      ok: true,
      itemCount: cart.itemCount,
      total: cart.total,
      cartUrl: cart.url,
      message: `Lagt i Oda-handlekurven 🛒 (${cart.itemCount} varer${cart.total ? `, ${cart.total} kr` : ""})`,
    };
  } catch (e) {
    if (e instanceof OdaError) return { ok: false, needsLogin: e.kind === "auth", message: e.message };
    return { ok: false, message: "Noe gikk galt hos Oda. Ingenting ble bestilt." };
  }
}
