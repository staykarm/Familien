// Julepynt i SVG (egne tegninger): juletre, nisse som titter fram, trerad til menyen og snøfall.
// Brukes bare når juletemaet er på (AppShell). Alt er pynt: aria-hidden og ingen trykk.

/** Lite juletre med stjerne og kuler. */
export function ChristmasTree({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 40 50" className={className} aria-hidden>
      <rect x="17" y="40" width="6" height="8" rx="1" fill="#8a5a3b" />
      <path d="M20 6 L33 22 H27 L36 33 H29 L38 42 H2 L11 33 H4 L13 22 H7 Z" fill="#2f7a55" />
      <path d="M20 6 L33 22 H27 L36 33 H29 L38 42 H20 Z" fill="#276a49" />
      <path d="M20 1.5 l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#f2b94b" />
      <circle cx="15" cy="20" r="1.8" fill="#c8463d" />
      <circle cx="24" cy="27" r="1.8" fill="#f2b94b" />
      <circle cx="12" cy="36" r="1.8" fill="#f2b94b" />
      <circle cx="27" cy="37" r="1.8" fill="#c8463d" />
      <circle cx="20" cy="31" r="1.5" fill="#fff" opacity=".9" />
    </svg>
  );
}

/** Rad med juletrær og snø, nederst i sidemenyen. */
export function TreeRow({ className = "" }: { className?: string }) {
  return (
    <div className={`relative flex items-end justify-center gap-1 ${className}`} aria-hidden>
      <ChristmasTree size={26} />
      <ChristmasTree size={38} />
      <ChristmasTree size={30} />
      <span className="absolute inset-x-0 bottom-0 h-2 rounded-full bg-white/90" />
    </div>
  );
}

/** Nisse som titter fram fra kanten nede til høyre (bare på større skjermer). */
export function PeekingNisse() {
  return (
    <svg
      width="96"
      height="88"
      viewBox="0 0 96 88"
      className="pointer-events-none fixed bottom-0 right-[max(12px,env(safe-area-inset-right))] z-10 hidden drop-shadow-sm md:block"
      aria-hidden
    >
      {/* Lue */}
      <path d="M18 52 C22 22 44 8 70 14 C78 16 86 24 88 32 C80 28 72 30 70 36 L76 52 Z" fill="#c8463d" />
      <circle cx="88" cy="34" r="7" fill="#fff" />
      <rect x="12" y="48" width="70" height="12" rx="6" fill="#fff" />
      {/* Ansikt */}
      <ellipse cx="47" cy="74" rx="26" ry="18" fill="#f6d2b8" />
      <circle cx="38" cy="70" r="3" fill="#3a3350" />
      <circle cx="56" cy="70" r="3" fill="#3a3350" />
      <circle cx="39" cy="69" r="1" fill="#fff" />
      <circle cx="57" cy="69" r="1" fill="#fff" />
      <circle cx="47" cy="77" r="4" fill="#e88f7a" />
      <circle cx="31" cy="78" r="4" fill="#f2a493" opacity=".6" />
      <circle cx="63" cy="78" r="4" fill="#f2a493" opacity=".6" />
    </svg>
  );
}

/** Rolig snøfall over hele siden. Stopper når brukeren har valgt mindre bevegelse. */
export function Snowfall({ count = 22 }: { count?: number }) {
  // Faste, «tilfeldige» verdier, så server og nettleser tegner det samme.
  const flakes = Array.from({ length: count }, (_, i) => {
    const r = (n: number) => ((Math.sin((i + 1) * n) + 1) / 2) % 1;
    return { left: r(12.9898) * 100, size: 4 + r(78.233) * 6, duration: 9 + r(39.425) * 10, delay: -r(4.123) * 18, drift: (r(9.71) - 0.5) * 60 };
  });
  return (
    <div className="jul-snow pointer-events-none fixed inset-0 z-[5] overflow-hidden" aria-hidden>
      {flakes.map((f, i) => (
        <span
          key={i}
          style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`, ["--drift" as string]: `${f.drift}px` }}
        />
      ))}
    </div>
  );
}
