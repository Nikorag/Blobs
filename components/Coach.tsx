"use client";

import { useSyncExternalStore } from "react";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

/** One-off tips shown at the moment they matter during someone's first game. */
export const TIPS = {
  call: "Count the tricks you think you'll win, then call it. Aces, kings and trumps are your best bets.",
  lead: "Your lead! Tap a card to lift it and tap again to play, or just flick it up onto the table.",
  follow: "Follow the suit that was led if you can. The bright cards are the ones you're allowed to play.",
  exact: "Now win exactly as many as you called. One too many hurts just as much as one too few!",
} as const;
export type Tip = keyof typeof TIPS;

const KEY = "blobs:tips";
const listeners = new Set<() => void>();
let seen: string | null = null;

function read(): string {
  if (seen === null) {
    try {
      seen = localStorage.getItem(KEY) ?? "";
    } catch {
      seen = "";
    }
  }
  return seen;
}

export function dismissTip(tip: Tip): void {
  const list = read().split(",").filter(Boolean);
  if (list.includes(tip)) return;
  seen = [...list, tip].join(",");
  try {
    localStorage.setItem(KEY, seen);
  } catch {
    // shown again next visit
  }
  listeners.forEach((l) => l());
}

export function useSeenTips(): readonly string[] {
  const raw = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => Object.keys(TIPS).join(","),
  );
  return raw.split(",");
}

export function CoachTip({ tip, className = "bottom-3" }: { tip: Tip | null; className?: string }) {
  const seenTips = useSeenTips();
  if (!tip || seenTips.includes(tip)) return null;
  return (
    <div key={tip} role="status" className={`anim-rise pointer-events-none absolute inset-x-3 z-20 flex items-end gap-2 ${className}`}>
      <Avatar index={2} size="md" className="anim-jiggle" mood="happy" />
      <div className="relative flex-1 rounded-2xl rounded-bl-md bg-cream py-2.5 pl-3.5 pr-10 text-[0.9rem] font-semibold leading-snug text-[#2a1630] shadow-lg">
        {TIPS[tip]}
        <button onClick={() => dismissTip(tip)} aria-label="Got it" className="pointer-events-auto absolute right-0 top-0 grid size-10 place-items-center text-[#2a1630]/60">
          <Icon name="close" className="size-4" />
        </button>
      </div>
    </div>
  );
}
