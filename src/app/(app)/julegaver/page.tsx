import { listGifts } from "@/actions/gifts";
import { GiftList } from "@/components/gifts/GiftList";
import { loadFamilyUi } from "@/lib/familyUi";
import { requireFamily } from "@/lib/session";

export const metadata = { title: "Julegaver – Familien" };

export default async function GiftsPage() {
  const session = await requireFamily();
  const [{ members }, { gifts, hidden }] = await Promise.all([loadFamilyUi(session), listGifts()]);
  const me = session.activeMember?.id ?? null;
  // Fellesprofilen («Felles») får ingen gaver, og den som bruker appen ser ikke gavene til seg selv.
  const recipients = members.filter((m) => !m.isShared && m.id !== me);
  return <GiftList initialGifts={gifts} members={recipients} hiddenForMe={hidden} meName={session.activeMember?.name ?? null} />;
}
