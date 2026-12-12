import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { LineGroup } from "@/lib/notes/sortLines";

/** Rask modell holder for å gruppere linjer. Kan overstyres med ANTHROPIC_NOTES_MODEL. */
const DEFAULT_MODEL = "claude-haiku-5-5";

export class NoteSortError extends Error {}

const schema = z.object({
  groups: z.array(
    z.object({
      name: z.string().describe("Kort kategorinavn på norsk, 1–3 ord, med stor forbokstav"),
      lines: z.array(z.number().int()).describe("Numrene på linjene som hører hjemme her, i en naturlig rekkefølge"),
    })
  ),
});

/**
 * Ber Claude dele linjene i et notat inn i kategorier. Gir gruppene med indekser (0-basert) i `lines`.
 * Kategoriene velges ut fra innholdet (pakkeliste, gjøremål, handleliste, ideer …).
 */
export async function categorizeNoteLines(title: string | null, lines: string[]): Promise<LineGroup[]> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new NoteSortError("ANTHROPIC_API_KEY mangler i Vercel.");
  const client = new Anthropic({ apiKey });
  let response;
  try {
    response = await client.beta.messages.parse({
      model: process.env.ANTHROPIC_NOTES_MODEL || DEFAULT_MODEL,
      max_tokens: 8000,
      output_config: { effort: "low", format: betaZodOutputFormat(schema) },
      system: [
        "Du sorterer linjene i et notat for en norsk familie etter kategori.",
        "Finn noen få naturlige kategorier ut fra hva notatet handler om (f.eks. for en pakkeliste: Klær, Toalettsaker, Mat, Elektronikk; for gjøremål: Hjemme, Jobb, Barna; for en handleliste: butikkavdelinger).",
        "Bruk 2–8 kategorier, og helst ikke kategorier med bare én linje hvis den passer et annet sted. Linjer som ikke passer noe sted, legges i «Annet» til slutt.",
        "Hver linje skal være med i nøyaktig én kategori. Bruk linjenumrene slik de står. Ikke endre, slå sammen eller dikt opp linjer.",
        "Sett kategoriene i en rekkefølge som er naturlig for notatet, og linjene i hver kategori i en naturlig rekkefølge.",
      ].join("\n"),
      messages: [
        {
          role: "user",
          content: `${title ? `Notatets tittel: ${title}\n\n` : ""}Linjer:\n${lines.map((l, i) => `${i}: ${l}`).join("\n")}`,
        },
      ],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new NoteSortError("ANTHROPIC_API_KEY er ugyldig. Sjekk nøkkelen i Vercel.");
    if (err instanceof Anthropic.RateLimitError) throw new NoteSortError("Claude er opptatt akkurat nå. Prøv igjen om litt.");
    if (err instanceof Anthropic.APIError) throw new NoteSortError(`Feil fra Claude (${err.status}). Prøv igjen.`);
    throw err;
  }
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    throw new NoteSortError("Claude klarte ikke å sortere notatet. Prøv igjen.");
  }
  return response.parsed_output.groups;
}
