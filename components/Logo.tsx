import { Avatar } from "./Avatar";

const LETTERS: [string, string][] = [
  ["B", "var(--jelly-coral)"],
  ["l", "var(--jelly-yellow)"],
  ["o", "var(--jelly-teal)"],
  ["b", "var(--jelly-purple)"],
  ["s", "var(--jelly-coral)"],
];

/** `compact` is the small wordmark for page headers; `wordmark` is the big one without its blobs. */
export function Logo({ compact = false, wordmark = false }: { compact?: boolean; wordmark?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      {!compact && !wordmark && (
        <div className="mb-3 flex items-end gap-1" aria-hidden>
          <Avatar index={1} size="lg" className="anim-jiggle -rotate-6" />
          <Avatar index={0} size="lg" className="anim-jiggle" />
          <Avatar index={3} size="lg" className="anim-jiggle rotate-6" />
        </div>
      )}
      <h1 aria-label="Blobs" className={`font-bold tracking-tight ${compact ? "text-2xl" : "text-[5.5rem] leading-none"}`}>
        {LETTERS.map(([ch, color], i) => (
          <span
            key={i}
            aria-hidden
            className="inline-block"
            style={{ color, WebkitTextStroke: compact ? undefined : "0.13em #1b1450", paintOrder: "stroke fill", textShadow: compact ? "0 0.08em 0 rgb(10 8 45 / 0.6)" : "0 0.09em 0 #1b1450, 0 0.18em 0.2em rgb(0 0 0 / 0.4)", transform: compact ? undefined : `translateY(${[0, 3, -2, 2, 0][i]}%) rotate(${[-4, 2, -2, 3, 5][i]}deg)` }}
          >
            {ch}
          </span>
        ))}
      </h1>
    </div>
  );
}
