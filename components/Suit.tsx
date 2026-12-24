import type { Suit } from "@/lib/game/types";

const PATHS: Record<Suit, string> = {
  h: "M50 90C22 68 8 52 8 33 8 19 18 10 30 10c9 0 16 5 20 13 4-8 11-13 20-13 12 0 22 9 22 23 0 19-14 35-42 57z",
  d: "M50 6c8 16 20 31 34 44-14 13-26 28-34 44-8-16-20-31-34-44C30 37 42 22 50 6z",
  s: "M50 7c7 15 41 32 41 54 0 12-9 20-20 20-6 0-11-2-15-7 1 9 5 14 11 19H33c6-5 10-10 11-19-4 5-9 7-15 7-11 0-20-8-20-20C9 39 43 22 50 7z",
  c: "M50 7c12 0 21 9 21 20 0 7-3 12-8 16 3-1 6-2 9-2 12 0 21 9 21 20s-9 20-21 20c-7 0-13-3-16-8 0 9 4 15 11 20H33c7-5 11-11 11-20-3 5-9 8-16 8-12 0-21-9-21-20s9-20 21-20c3 0 6 1 9 2-5-4-8-9-8-16C29 16 38 7 50 7z",
};

/** A suit symbol in the current text colour. `gloss` adds the jelly highlight used on big pips. */
export function SuitMark({ suit, className = "", gloss = false }: { suit: Suit; className?: string; gloss?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={`block shrink-0 ${className}`}>
      <path d={PATHS[suit]} fill="currentColor" />
      {gloss && <ellipse cx={suit === "h" ? 30 : 42} cy={suit === "h" ? 27 : 30} rx={suit === "h" ? 9 : 6} ry={suit === "h" ? 6 : 10} fill="#fff" opacity="0.5" transform={`rotate(-25 ${suit === "h" ? "30 27" : "42 30"})`} />}
    </svg>
  );
}

/** Jacks, queens and kings are blobs in their suit's colour. */
export function CourtBlob({ rank, className = "" }: { rank: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={`block overflow-visible ${className}`}>
      <path d="M50 28c26 0 38 20 38 40 0 17-10 24-38 24s-38-7-38-24c0-20 12-40 38-40z" fill="currentColor" />
      <path d="M12 68c0 17 10 24 38 24s38-7 38-24c-3 11-14 15-38 15s-35-4-38-15z" fill="#000" opacity="0.18" />
      <ellipse cx="31" cy="44" rx="10" ry="5.5" fill="#fff" opacity="0.6" transform="rotate(-28 31 44)" />
      {rank === 13 && (
        <>
          <path d="M28 33L24 8l14 12L50 3l12 17L76 8l-4 25c-14-5-30-5-44 0z" fill="#ffc83d" stroke="#c47a0c" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="50" cy="21" r="4" fill="#ff6a55" />
          <path d="M34 72c5-6 11-5 16-1 5-4 11-5 16 1-4 6-11 6-16 2-5 4-12 4-16-2z" fill="#2a1630" />
        </>
      )}
      {rank === 12 && (
        <>
          <path d="M30 31c3-10 9-15 13-10 1-8 13-8 14 0 4-5 10 0 13 10-12-4-28-4-40 0z" fill="#ffe58a" stroke="#c47a0c" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="50" cy="20" r="3.5" fill="#ff8fc0" />
          <path d="M28 53l-6-4M29 58l-7-1M72 53l6-4M71 58l7-1" stroke="#2a1630" strokeWidth="3" strokeLinecap="round" />
          <path d="M43 72c2 5 12 5 14 0-4-3-10-3-14 0z" fill="#e8375f" />
        </>
      )}
      {rank === 11 && (
        <>
          <path d="M20 37c4-19 21-27 41-21 11 3 18 11 20 21-18-7-43-7-61 0z" fill="#2a1630" />
          <path d="M69 21c4-13 13-17 22-15-3 11-9 18-18 20z" fill="#ffc83d" stroke="#c47a0c" strokeWidth="2" strokeLinejoin="round" />
          <path d="M40 71c4 6 15 6 20-2" fill="none" stroke="#2a1630" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      <circle cx="36" cy="58" r="5.5" fill="#2a1630" />
      <circle cx="64" cy="58" r="5.5" fill="#2a1630" />
      <circle cx="37.8" cy="56" r="1.9" fill="#fff" />
      <circle cx="65.8" cy="56" r="1.9" fill="#fff" />
    </svg>
  );
}
