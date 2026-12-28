"use client";

import { useEffect, useRef } from "react";
import { scoreFor } from "@/lib/game/engine";
import type { RoomView } from "@/lib/game/types";
import { duckMusic, play, setMusic } from "./audio";

/** Music and effects for the big screen, driven by what it is showing. */
export function useBoardSounds(view: RoomView | null): void {
  const track = view && view.phase !== "Lobby" && view.phase !== "End" ? "table" : "menu";
  useEffect(() => setMusic(track), [track]);
  useEffect(() => () => setMusic(null), []);

  const before = useRef<RoomView | null>(null);
  useEffect(() => {
    const prev = before.current;
    before.current = view;
    if (!prev || !view || prev === view) return;

    if (view.phase === "Lobby") {
      if (view.players.length > prev.players.length) play("yourTurn", { volume: 0.8 });
      return;
    }
    if (view.phase !== prev.phase) {
      if (view.phase === "Recap") {
        const round = view.history[view.history.length - 1];
        const scores = round ? view.players.map((p) => scoreFor(round, p.id)) : [];
        // Celebrate whoever made their call. Almost every round someone also misses, and the "blob"
        // splat straight after sounded like a cough: each phone still plays its own.
        play(scores.some((s) => s >= 0) ? "boardRound" : "gameLose", { delay: 0.2 });
        return;
      }
      if (view.phase === "End") {
        duckMusic(2.4);
        play("gameWin");
        return;
      }
    }
    if (view.roundNumber !== prev.roundNumber || prev.phase === "Lobby") {
      play("reveal");
      return;
    }
    const cards = (v: RoomView) => v.players.reduce((sum, p) => sum + p.handCount, 0);
    const calls = (v: RoomView) => v.players.filter((p) => p.call !== null).length;
    if (cards(view) < cards(prev)) {
      play("cardPlay", { rate: 0.92 + Math.random() * 0.16 });
      if (view.trick.length === 0 && view.lastTrick) play("boardTrick", { delay: 0.4 });
    } else if (calls(view) > calls(prev)) play("tap", { volume: 1.5, rate: 0.9 + calls(view) * 0.05 });
  }, [view]);
}
