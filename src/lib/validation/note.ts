import { z } from "zod";

const MAX_BYTES = 300_000;

/** Tiptap-dokument. Strukturen inni stoler vi på editoren for, men toppnivå og størrelse sjekkes. */
export const noteDocSchema = z
  .object({ type: z.literal("doc"), content: z.array(z.unknown()).optional() })
  .passthrough()
  .refine((d) => JSON.stringify(d).length <= MAX_BYTES, { message: "Notatet er for stort" });

export const saveNoteSchema = z.object({
  id: z.uuid(),
  version: z.number().int().min(1),
  content: noteDocSchema,
});

/** Linjene som sendes til Claude for sortering etter kategori. */
export const sortNoteLinesSchema = z.object({
  title: z.string().max(300).nullable(),
  lines: z
    .array(z.string().max(1000))
    .min(2, "Notatet må ha minst to linjer for å sorteres")
    .max(400, "Notatet har for mange linjer til å sorteres (maks 400)"),
});
