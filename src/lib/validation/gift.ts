import { z } from "zod";

const title = z.string().trim().max(200, "Gaven har for langt navn");
const note = z.string().trim().max(500, "Notatet er for langt").nullable();
const price = z.number().int("Prisen må være et helt tall").min(0, "Prisen kan ikke være negativ").max(1_000_000, "Prisen er for høy").nullable();

/** Ny gave: til et familiemedlem eller en annen person (navn). */
export const newGiftSchema = z
  .object({
    memberId: z.uuid().nullable(),
    recipientName: z.string().trim().min(1, "Skriv hvem gaven er til").max(60, "Navnet er for langt").nullable(),
    title: title.min(1, "Skriv hva gaven er"),
    price: price.optional(),
    note: note.optional(),
  })
  .refine((g) => g.memberId || g.recipientName, { message: "Velg hvem gaven er til" });

/** Endring av en gave (bare feltene som er med). */
export const giftPatchSchema = z.object({
  id: z.uuid(),
  title: title.optional(),
  price: price.optional(),
  note: note.optional(),
  bought: z.boolean().optional(),
});

export type NewGiftInput = z.input<typeof newGiftSchema>;
export type GiftPatchInput = z.input<typeof giftPatchSchema>;
