import { ChristmasTree } from "@/components/christmas/Decor";

/** Julebanner øverst på «I dag»: nedtelling til julaften med juletrær på hver side. */
export function ChristmasBanner({ text }: { text: string }) {
  return (
    <section
      className="relative flex items-end justify-between gap-2 overflow-hidden rounded-3xl px-3 pb-2 pt-3 text-white shadow-sm"
      style={{ background: "linear-gradient(135deg, #a5332c, #c8463d 55%, #2f7a55)" }}
      aria-label="Jul"
    >
      <ChristmasTree size={34} />
      <div className="min-w-0 flex-1 pb-1 text-center">
        <p className="font-display text-xl font-bold leading-tight wrap-break-word sm:text-2xl">{text}</p>
        <p className="text-sm text-white/85">🎅 Ho ho ho fra nissen</p>
      </div>
      <ChristmasTree size={44} />
    </section>
  );
}
