"use client";

import { cardName, rankLabel } from "@/lib/game/cards";
import type { CardStyle } from "@/lib/game/look";
import type { Card, Suit } from "@/lib/game/types";
import { useCosmetics } from "./CosmeticsProvider";
import { CourtBlob, SuitMark } from "./Suit";

/** Whose card style to draw: yours always shows in your chosen style, everyone else's in theirs. */
export function cardStyleOf(view: { you: string; players: { id: string; look: { cards: CardStyle } }[] }, playerId: string | null, equipped: CardStyle): CardStyle {
  if (playerId === null || playerId === view.you) return equipped;
  return view.players.find((p) => p.id === playerId)?.look.cards ?? "classic";
}

/**
 * The angle a card lands on the table at, as a CSS `--tilt` value. Derived from the card itself so it
 * looks tossed down at random, yet every player (and The Board) sees it land the same way.
 */
export function cardTilt(card: Card): React.CSSProperties {
  let h = card.rank * 2654435761 + card.suit.charCodeAt(0) * 40503;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  let deg = (h % 31) - 15; // -15..15
  if (Math.abs(deg) < 4) deg = deg < 0 ? -4 - (h % 3) : 4 + (h % 3); // never lands straight
  return { "--tilt": `${deg}deg` } as React.CSSProperties;
}

export type CardSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZES: Record<CardSize, { box: string; corner: string; pip: string; court: string }> = {
  xs: { box: "w-8 h-11 rounded-lg", corner: "text-[12px]", pip: "size-4", court: "size-5" },
  sm: { box: "w-11 h-16 rounded-[0.7rem]", corner: "text-base", pip: "size-6", court: "size-8" },
  md: { box: "w-[3.75rem] h-[5.5rem] rounded-xl", corner: "text-lg", pip: "size-8", court: "size-10" },
  lg: { box: "w-[4.75rem] h-[6.9rem] rounded-2xl", corner: "text-[1.35rem]", pip: "size-10", court: "size-[3.4rem]" },
  xl: { box: "w-[5.5rem] h-32 rounded-2xl", corner: "text-2xl", pip: "size-12", court: "size-16" },
};

/** Each suit gets its own jelly colour, like the coloured blobs on the cards in the key art. */
const SUIT_COLOR: Record<Suit, string> = {
  c: "var(--suit-c)",
  h: "var(--suit-h)",
  d: "var(--suit-d)",
  s: "var(--suit-s)",
};

/** Card face and back for each style. Classic is the original look. */
const STYLES: Record<CardStyle, { face: string; back: string; trim: string }> = {
  classic: {
    face: "from-[var(--cream)] to-[var(--cream-2)]",
    back: "bg-[radial-gradient(circle_at_30%_25%,#b99cff,#6d3fd8_70%)]",
    trim: "ring-[var(--cream)]",
  },
  mint: {
    face: "from-[#f1fff8] to-[#bfeedd]",
    back: "bg-[radial-gradient(circle_at_30%_25%,#7ff0c8,#0e9f94_70%)]",
    trim: "ring-[#f1fff8]",
  },
  candy: {
    face: "from-[#fff1f6] to-[#ffc9dc]",
    back: "bg-[repeating-linear-gradient(45deg,#ff6fa5_0_8px,#ffb3d0_8px_16px)]",
    trim: "ring-[#fff1f6]",
  },
  ice: {
    face: "from-[#f4fbff] to-[#c6e4fa]",
    back: "bg-[radial-gradient(circle_at_30%_25%,#d8f1ff,#3f86e0_75%)]",
    trim: "ring-[#f4fbff]",
  },
  gold: {
    face: "from-[#fff6cf] to-[#f0cf74]",
    back: "bg-[linear-gradient(145deg,#fff1a8,#d9a520_45%,#8a5a06_100%)]",
    trim: "ring-[#fff6cf]",
  },
};

interface Props {
  card: Card;
  size?: CardSize;
  className?: string;
  style?: React.CSSProperties;
  /** Just the rank and one central suit symbol, for small displays where the corner index is clutter. */
  minimal?: boolean;
  /** Draw in this style instead of the player's chosen one (for store previews). */
  styleId?: CardStyle;
}

export function PlayingCard({ card, size = "md", className = "", style, minimal = false, styleId }: Props) {
  const equipped = useCosmetics().cards;
  const look = STYLES[styleId ?? equipped];
  const s = SIZES[size];
  return (
    <div
      role="img"
      aria-label={cardName(card)}
      style={{ ...style, color: SUIT_COLOR[card.suit] }}
      className={`relative shrink-0 select-none bg-gradient-to-b ${look.face} shadow-[inset_0_2px_0_rgb(255_255_255/0.9),inset_0_0_0_1px_rgb(120_90_40/0.18),0_3px_0_rgb(120_90_40/0.45),0_7px_12px_-3px_rgb(0_0_0/0.5)] ${s.box} ${className}`}
    >
      {minimal ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 font-bold leading-none">
          <span className={s.corner}>{rankLabel(card.rank)}</span>
          <SuitMark suit={card.suit} gloss className={s.pip} />
        </div>
      ) : (
        <>
          <div className={`absolute left-1.5 top-1.5 flex w-[1.1em] flex-col items-center gap-[0.12em] font-bold leading-none ${s.corner}`}>
            <span className={card.rank === 10 ? "-ml-px tracking-[-0.12em]" : ""}>{rankLabel(card.rank)}</span>
            <SuitMark suit={card.suit} className="size-[0.72em]" />
          </div>
          {card.rank >= 11 && card.rank <= 13 ? (
            <CourtBlob rank={card.rank} className={`absolute bottom-[7%] right-[7%] ${s.court}`} />
          ) : (
            <SuitMark suit={card.suit} gloss className={`absolute bottom-[10%] right-[10%] ${card.rank === 14 ? s.court : s.pip}`} />
          )}
        </>
      )}
    </div>
  );
}

export function CardBack({ size = "xs", className = "", styleId }: { size?: CardSize; className?: string; styleId?: CardStyle }) {
  const equipped = useCosmetics().cards;
  const look = STYLES[styleId ?? equipped];
  return (
    <div
      aria-hidden
      className={`shrink-0 ${look.back} ring-2 ${look.trim} ring-inset ${SIZES[size].box} ${className}`}
    />
  );
}
