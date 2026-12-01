"use client";

import { useMemo, useState } from "react";
import { Check, EyeOff, Plus, Trash2, UserPlus } from "lucide-react";
import { addGift, addGiftPerson, deleteGift, restoreGift, updateGift } from "@/actions/gifts";
import { autosaveLabel, useAutosave } from "@/components/useAutosave";
import { Avatar } from "@/components/ui/Avatar";
import { useUndo } from "@/components/ui/UndoToast";
import { buttonSecondary, card } from "@/components/ui/styles";
import type { CalendarMember } from "@/lib/calendar/types";
import { giftTotals, groupGifts, kroner, type Recipient } from "@/lib/gifts/group";
import type { Gift } from "@/lib/gifts/types";

// Julegaver: én liste med hva vi skal kjøpe til hvem, gruppert per person. Alt lagres mens man skriver,
// et trykk på sirkelen krysser av «kjøpt», og sletting kan angres. Gaver til den som bruker appen, vises ikke.

const parsePrice = (s: string): number | null => {
  const n = Number(s.replace(/[^\d]/g, ""));
  return s.trim() === "" || !Number.isFinite(n) ? null : Math.min(n, 1_000_000);
};

function GiftRow({ gift, onChange, onDelete }: { gift: Gift; onChange: (g: Gift) => void; onDelete: (g: Gift) => void }) {
  const [title, setTitle] = useState(gift.title);
  const [price, setPrice] = useState(gift.price === null ? "" : String(gift.price));
  const { state } = useAutosave({ title, price }, async (v) => {
    if (!v.title.trim()) return true; // Tom tittel lagres ikke (slett i stedet).
    const res = await updateGift({ id: gift.id, title: v.title, price: parsePrice(v.price) });
    if (res.ok && res.gift) onChange(res.gift);
    return res.ok;
  });

  async function toggle() {
    onChange({ ...gift, bought: !gift.bought });
    const res = await updateGift({ id: gift.id, bought: !gift.bought });
    if (!res.ok) onChange(gift);
  }

  return (
    <li className="flex items-center gap-2 py-1">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-pressed={gift.bought}
        aria-label={gift.bought ? `Kjøpt: ${gift.title}. Trykk for å angre` : `Merk som kjøpt: ${gift.title}`}
        className={`grid size-10 shrink-0 place-items-center rounded-full border-2 transition ${gift.bought ? "border-[#2e9d57] bg-[#2e9d57] text-white" : "border-line text-transparent hover:border-[#2e9d57] hover:text-[#2e9d57]/50"}`}
      >
        <Check size={20} strokeWidth={3} aria-hidden />
      </button>
      {/* Tekstfelt som vokser med teksten, så lange gavenavn brytes i stedet for å kuttes. Enter lukker feltet. */}
      <textarea
        aria-label="Gave"
        rows={1}
        value={title}
        onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        maxLength={200}
        className="field-sizing-content min-h-10 min-w-0 flex-1 resize-none rounded-xl bg-transparent px-2 py-2 font-semibold leading-snug text-ink outline-none wrap-break-word focus:bg-card-soft"
      />
      <label className="flex shrink-0 items-center gap-1 text-sm text-ink-light">
        <input
          aria-label={`Pris for ${title}`}
          inputMode="numeric"
          placeholder="Pris"
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))}
          className="min-h-10 w-20 rounded-xl bg-transparent px-2 text-right tabular-nums text-ink outline-none placeholder:text-ink-faint focus:bg-card-soft"
        />
        kr
      </label>
      <span className="hidden w-16 text-xs text-ink-light sm:inline" aria-live="polite">
        {state === "error" ? autosaveLabel(state) : state === "saving" ? "Lagrer …" : ""}
      </span>
      <button type="button" onClick={() => onDelete(gift)} aria-label={`Slett ${title}`} className="grid size-10 shrink-0 place-items-center rounded-full text-ink-light hover:bg-card-soft hover:text-ink">
        <Trash2 size={18} aria-hidden />
      </button>
    </li>
  );
}

function AddGift({ recipient, onAdd }: { recipient: Recipient; onAdd: (r: Recipient, title: string) => Promise<boolean> }) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex items-center gap-2 py-1"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim() || busy) return;
        setBusy(true);
        if (await onAdd(recipient, title.trim())) setTitle("");
        setBusy(false);
      }}
    >
      <span className="grid size-10 shrink-0 place-items-center text-ink-light">
        <Plus size={20} aria-hidden />
      </span>
      <input
        aria-label={`Ny gave til ${recipient.name}`}
        placeholder={`Ny gave til ${recipient.name}`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={200}
        enterKeyHint="done"
        className="min-h-10 min-w-0 flex-1 rounded-xl bg-transparent px-2 outline-none placeholder:text-ink-faint focus:bg-card-soft"
      />
      {title.trim() && (
        <button type="submit" disabled={busy} className="min-h-10 shrink-0 rounded-xl bg-primary px-3 text-sm font-bold text-white disabled:opacity-50">
          Legg til
        </button>
      )}
    </form>
  );
}

export function GiftList({ initialGifts, members, hiddenForMe, meName }: { initialGifts: Gift[]; members: CalendarMember[]; hiddenForMe: number; meName: string | null }) {
  const [gifts, setGifts] = useState(initialGifts);
  const [extra, setExtra] = useState<string[]>([]);
  const [newPerson, setNewPerson] = useState("");
  const [hideBought, setHideBought] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const undo = useUndo((m) => setMessage(m ?? null));

  const recipients = useMemo(() => groupGifts(gifts, members, extra), [gifts, members, extra]);
  const totals = giftTotals(recipients);
  const memberOf = (id: string | null) => members.find((m) => m.id === id);

  const change = (g: Gift) => setGifts((list) => list.map((x) => (x.id === g.id ? g : x)));

  async function add(r: Recipient, title: string) {
    const res = await addGift({ memberId: r.memberId, recipientName: r.memberId ? null : r.name, title });
    if (!res.ok || !res.gift) {
      setMessage(res.message ?? "Kunne ikke lagre gaven");
      return false;
    }
    setGifts((list) => [...list, res.gift!]);
    setMessage(null);
    return true;
  }

  async function remove(g: Gift) {
    setGifts((list) => list.filter((x) => x.id !== g.id));
    const res = await deleteGift(g.id);
    if (!res.ok || !res.deleted) {
      setGifts((list) => [...list, g]);
      setMessage(res.message ?? "Kunne ikke slette gaven");
      return;
    }
    const deleted = res.deleted;
    undo.offer({
      text: `«${deleted.title}» er slettet`,
      run: async () => {
        const r = await restoreGift(deleted);
        if (r.ok) setGifts((list) => [...list, deleted]);
        return r;
      },
    });
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold sm:text-2xl lg:text-3xl">🎄 Julegaver</h1>
          <p className="text-sm text-ink-light">
            {totals.count === 0
              ? "Skriv inn hva dere har tenkt å kjøpe, under hver person."
              : `${totals.bought} av ${totals.count} kjøpt${totals.total ? ` · ${kroner(totals.boughtTotal)} av ${kroner(totals.total)}` : ""}`}
          </p>
        </div>
        {totals.bought > 0 && (
          <button type="button" onClick={() => setHideBought((h) => !h)} aria-pressed={hideBought} className={`${buttonSecondary} min-h-10 text-sm`}>
            <EyeOff size={16} aria-hidden />
            {hideBought ? "Vis kjøpte" : "Skjul kjøpte"}
          </button>
        )}
      </div>

      {meName && (
        <p className="rounded-2xl bg-primary-soft px-4 py-2 text-sm">
          Gaver til deg ({meName}) vises ikke her{hiddenForMe > 0 ? `, så du ikke ser hva du får.` : "."}
        </p>
      )}
      {message && (
        <p role="alert" className="rounded-2xl bg-sun px-4 py-2 text-sm font-semibold">
          {message}
        </p>
      )}

      <section className={`${card} flex flex-col`}>
        {recipients.map((r, i) => {
          const m = memberOf(r.memberId);
          const shown = hideBought ? r.gifts.filter((g) => !g.bought) : r.gifts;
          return (
            <div key={r.key} className={`flex flex-col py-2 ${i > 0 ? "border-t-2 border-line" : ""}`}>
              <h2 className="flex items-center gap-2 px-1 pb-1">
                {m ? <Avatar name={m.name} color={m.color} icon={m.icon} url={m.avatarUrl} size={28} /> : <Avatar name={r.name} color="#b29f8c" icon="🎁" size={28} />}
                <span className="font-bold" style={m ? { color: m.color } : undefined}>
                  {r.name}
                </span>
                {r.gifts.length > 0 && (
                  <span className="ml-auto text-xs tabular-nums text-ink-light">
                    {r.bought} av {r.gifts.length} kjøpt{r.total ? ` · ${kroner(r.total)}` : ""}
                  </span>
                )}
              </h2>
              <ul className="flex flex-col">
                {shown.map((g) => (
                  <GiftRow key={g.id} gift={g} onChange={change} onDelete={(x) => void remove(x)} />
                ))}
              </ul>
              <AddGift recipient={r} onAdd={add} />
            </div>
          );
        })}

        <form
          className="flex items-center gap-2 border-t-2 border-line pt-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const name = newPerson.trim();
            if (!name) return;
            setExtra((list) => [...list, name]);
            setNewPerson("");
            // Lagres, så personen er der også neste gang (som en gave uten navn).
            const res = await addGiftPerson(name);
            if (res.ok && res.gift) setGifts((list) => [...list, res.gift!]);
            else setMessage(res.message ?? "Kunne ikke lagre personen");
          }}
        >
          <span className="grid size-10 shrink-0 place-items-center text-ink-light">
            <UserPlus size={20} aria-hidden />
          </span>
          <input
            aria-label="Legg til person"
            placeholder="Legg til person, f.eks. Farmor"
            value={newPerson}
            onChange={(e) => setNewPerson(e.target.value)}
            maxLength={60}
            className="min-h-10 min-w-0 flex-1 rounded-xl bg-transparent px-2 outline-none placeholder:text-ink-faint focus:bg-card-soft"
          />
          {newPerson.trim() && (
            <button type="submit" className="min-h-10 shrink-0 rounded-xl bg-primary px-3 text-sm font-bold text-white">
              Legg til
            </button>
          )}
        </form>
      </section>
      {undo.node}
    </div>
  );
}
