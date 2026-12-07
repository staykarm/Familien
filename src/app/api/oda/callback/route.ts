import { NextResponse } from "next/server";
import { finishOdaLogin } from "@/lib/oda/session";
import { requireFamily } from "@/lib/session";

/** Oda sender brukeren hit etter innlogging. Tokenene lagres kryptert (oda_mcp_connection). */
export async function GET(req: Request) {
  await requireFamily();
  const url = new URL(req.url);
  const back = (status: string) => NextResponse.redirect(`${url.origin}/innstillinger?oda=${status}#oda`);

  if (url.searchParams.get("error")) return back("avbrutt");
  const code = url.searchParams.get("code");
  if (!code) return back("ugyldig");
  try {
    await finishOdaLogin(code, url.searchParams.get("state"));
    return back("koblet");
  } catch (e) {
    console.error("Oda-innlogging feilet", e);
    return back("feil");
  }
}
