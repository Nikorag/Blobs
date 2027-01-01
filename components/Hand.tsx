"use client";

import { useRef } from "react";
import { vibrate } from "@/lib/client/identity";
import { useSettings } from "@/lib/client/settings";
import { cardName, sameCard } from "@/lib/game/cards";
import type { Card } from "@/lib/game/types";
import { CardBack, PlayingCard } from "./PlayingCard";

/** How far up a card has to be dragged for letting go to play it. */
const FLICK_PX = 64;
const TAP_SLOP_PX = 8;

interface Props {
  cards: Card[];
  /** Cards you hold but may not look at yet (calling blind). */
  faceDown?: number;
  playable: Card[];
  selected: Card | null;
  hinted: Card | null;
  refused: Card | null;
  /** Changes every round so the new hand is dealt in. */
  dealKey: number;
  myTurn: boolean;
  disabled: boolean;
  /** A tap: lifts a card, or plays the one already lifted. */
  onTap: (card: Card) => void;
  /** A flick onto the table. */
  onFlick: (card: Card) => void;
}

export function Hand({ cards, faceDown = 0, playable, selected, hinted, refused, dealKey, myTurn, disabled, onTap, onFlick }: Props) {
  const n = cards.length;
  const large = useSettings().largeCards;
  const width = large ? "5.5rem" : "4.75rem";
  // Cards overlap just enough for the whole fan to fit, and never spread wider than a small gap.
  const gap = n > 1 ? `min(0.25rem, calc((100cqw - 3rem - ${width} * ${n}) / ${n - 1}))` : "0px";
  const mid = (n - 1) / 2;
  const turn = Math.min(5, 26 / Math.max(n, 1));

  return (
    <div className={`flex items-end justify-center px-6 pb-3 pt-6 ${large ? "min-h-[11.25rem]" : "min-h-[10rem]"}`} style={{ containerType: "inline-size" }} aria-label="Your hand">
      {Array.from({ length: faceDown }, (_, i) => (
        <div key={`${dealKey}:down${i}`} role="img" aria-label="Your card, face down" className="anim-deal">
          <CardBack size={large ? "xl" : "lg"} className="shadow-lg" />
        </div>
      ))}
      {cards.map((card, i) => {
        const isPlayable = playable.some((c) => sameCard(c, card));
        const isSelected = selected !== null && sameCard(selected, card);
        const isHinted = hinted !== null && sameCard(hinted, card);
        const isRefused = refused !== null && sameCard(refused, card);
        const off = i - mid;
        const lift = isSelected ? 26 : myTurn && isPlayable ? 8 : 0;
        return (
          <HandCard
            key={`${dealKey}:${card.rank}${card.suit}`}
            transform={`translateY(${(off * off * turn * 0.28 - lift).toFixed(1)}px) rotate(${isSelected ? 0 : (off * turn).toFixed(2)}deg)`}
            style={{ marginLeft: i === 0 ? 0 : gap, zIndex: isSelected ? 20 : i }}
            label={`${cardName(card)}${isSelected ? ", selected. Tap again to play" : isPlayable && myTurn ? ", playable" : ""}${isHinted ? ", suggested" : ""}`}
            disabled={disabled}
            draggable={myTurn}
            padDefault={myTurn && isPlayable}
            onTap={() => onTap(card)}
            onFlick={() => onFlick(card)}
            dim={myTurn && !isPlayable}
          >
            <div className="anim-deal" style={{ animationDelay: `${i * 70}ms`, "--fx": `${-off * 40}px` } as React.CSSProperties}>
              <div className={isRefused ? "anim-shake" : ""}>
                <PlayingCard card={card} size={large ? "xl" : "lg"} className={isSelected ? "ring-4 ring-accent" : isHinted ? "ring-4 ring-good" : ""} />
              </div>
            </div>
          </HandCard>
        );
      })}
    </div>
  );
}

interface HandCardProps {
  transform: string;
  style: React.CSSProperties;
  label: string;
  disabled: boolean;
  draggable: boolean;
  padDefault: boolean;
  dim: boolean;
  onTap: () => void;
  onFlick: () => void;
  children: React.ReactNode;
}

function HandCard({ transform, style, label, disabled, draggable, padDefault, dim, onTap, onFlick, children }: HandCardProps) {
  const from = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const armed = useRef(false);

  /** Follow the finger directly, without re-rendering the hand on every move. */
  const place = (el: HTMLElement, value: string, follow: boolean) => {
    el.style.transition = follow ? "none" : "";
    el.style.transform = value;
    el.style.zIndex = follow ? "30" : String(style.zIndex ?? "");
  };

  return (
    <button
      disabled={disabled}
      data-pad-default={padDefault ? "" : undefined}
      aria-label={label}
      style={{ ...style, transform }}
      className={`relative shrink-0 origin-bottom touch-none rounded-2xl transition-[transform,filter] duration-200 ${dim ? "brightness-[.5] saturate-50" : ""}`}
      onClick={() => {
        if (!moved.current) onTap();
        moved.current = false;
      }}
      onPointerDown={(e) => {
        moved.current = false;
        armed.current = false;
        if (!draggable) return;
        from.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!from.current) return;
        const dx = e.clientX - from.current.x;
        const dy = e.clientY - from.current.y;
        if (!moved.current && Math.hypot(dx, dy) < TAP_SLOP_PX) return;
        moved.current = true;
        const past = dy < -FLICK_PX;
        if (past && !armed.current) vibrate(8);
        armed.current = past;
        place(e.currentTarget, `translate(${dx}px, ${Math.min(dy, 20)}px) scale(${past ? 1.08 : 1})`, true);
      }}
      onPointerUp={(e) => {
        if (!from.current) return;
        from.current = null;
        if (!moved.current) return;
        place(e.currentTarget, transform, false);
        if (armed.current) onFlick();
      }}
      onPointerCancel={(e) => {
        from.current = null;
        place(e.currentTarget, transform, false);
      }}
    >
      {children}
    </button>
  );
}
