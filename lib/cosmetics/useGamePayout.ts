"use client";

import { useEffect } from "react";
import { useCosmetics } from "@/components/CosmeticsProvider";
import type { RoomView } from "@/lib/game/types";
import { gameFacts, LEVEL_UP_COINS, levelOf, xpFor } from "@/lib/progress/progress";
import { gameReward } from "./wallet";

export interface GamePayout {
  coins: number;
  xp: number;
  /** Total experience before and after this game. */
  from: number;
  to: number;
  /** Levels gained, and the bonus coins that came with them. */
  levels: number;
  bonus: number;
}

/** Pays out a finished game (once) and describes what it was worth. Null until the wallet has loaded. */
export function useGamePayout(view: RoomView): GamePayout | null {
  const { status, xp: total, settle, isSettled } = useCosmetics();
  const ready = status === "ready" && view.phase === "End";

  useEffect(() => {
    if (ready) settle(view);
  }, [ready, settle, view]);

  if (!ready || !isSettled(view)) return null;
  const xp = xpFor(gameFacts(view));
  const from = Math.max(0, total - xp);
  const levels = levelOf(total).level - levelOf(from).level;
  return { coins: gameReward(view), xp, from, to: total, levels, bonus: levels * LEVEL_UP_COINS };
}
