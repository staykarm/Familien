import { NextResponse } from "next/server";
import { startOdaLogin } from "@/lib/oda/session";
import { requireFamily } from "@/lib/session";

/** Starter innloggingen hos Oda (OAuth). Oda sender brukeren tilbake til /api/oda/callback. */
export async function GET(req: Request) {
  await requireFamily();
  const url = new URL(req.url);
  try {
    return NextResponse.redirect(await startOdaLogin(url.origin));
  } catch (e) {
    console.error("Oda-innlogging kunne ikke startes", e);
    const status = e instanceof Error && e.message.includes("TOKEN_ENCRYPTION_KEY") ? "mangler-nokkel" : "feil";
    return NextResponse.redirect(`${url.origin}/innstillinger?oda=${status}#oda`);
  }
}
