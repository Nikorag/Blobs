"use client";

import { useEffect, useState } from "react";
import { play } from "@/lib/client/audio";
import { sparkle, splat } from "@/lib/client/fx";
import { vibrate } from "@/lib/client/identity";
import type { RoomHandle } from "@/lib/client/roomHandle";
import { RECAP_MS, scoreFor } from "@/lib/game/engine";
import type { RoomView } from "@/lib/game/types";
import { Avatar } from "./Avatar";
import { Sheet } from "./Sheet";

/** How the round went. `hold` keeps it back until the last trick has been cleared away. */
export function RecapSheet({ room, view, hold }: { room: RoomHandle; view: RoomView; hold: boolean }) {
  const inRecap = view.phase === "Recap";
  const open = inRecap && !hold;
  const result = view.history[view.history.length - 1];
  const { act, serverNow } = room;
  const [now, setNow] = useState(serverNow);
  const iAmReady = view.recapReady.includes(view.you);
  const recapAt = view.recapAt;

  // A sting for how you did this round: spot on, or blobbed.
  const roundNo = view.history.length;
  const myScore = result ? scoreFor(result, view.you) : null;
  useEffect(() => {
    if (!open || myScore === null) return;
    const [x, y] = [window.innerWidth / 2, window.innerHeight * 0.4];
    if (myScore < 0) {
      play("blob");
      splat(x, y);
      vibrate([60, 40, 120]);
    } else {
      play("spotOn");
      sparkle(x, y, "#5eeaa0", 30);
      vibrate([20, 30, 20, 30, 40]);
    }
  }, [open, roundNo, myScore]);

  // Count down on the server's clock, then ask for the next round (the server ignores duplicates).
  useEffect(() => {
    if (!inRecap || recapAt === null) return;
    const tick = setInterval(() => setNow(serverNow()), 250);
    const fire = setTimeout(() => act({ type: "advance" }), Math.max(0, recapAt - serverNow()) + 150 + Math.random() * 400);
    return () => {
      clearInterval(tick);
      clearTimeout(fire);
    };
  }, [inRecap, recapAt, act, serverNow]);

  if (!open || !result) return null;
  const rows = view.players
    .map((p) => ({ p, score: scoreFor(result, p.id), called: result.calls[p.id], won: result.tricks[p.id] }))
    .sort((a, b) => b.p.total - a.p.total);
  const lastRound = result.cards === 1;
  const progress = recapAt === null ? 0 : Math.min(1, 1 - Math.max(0, recapAt - now) / RECAP_MS);
  const mine = rows.find((r) => r.p.id === view.you)!;
  const blobbed = mine.score < 0;

  return (
    <Sheet open title={undefined}>
      <div className="mb-4 flex flex-col items-center text-center">
        <Avatar look={mine.p.look} size="lg" mood={blobbed ? "sad" : "happy"} className={blobbed ? "anim-squish" : "anim-jiggle"} />
        <h2 className={`anim-pop mt-2 text-4xl font-bold ${blobbed ? "text-bad" : "text-good"}`}>{blobbed ? "Blobbed!" : "Spot on!"}</h2>
        <p className="font-semibold text-muted">
          You called {mine.called} and won {mine.won}
        </p>
      </div>
      <ul className="space-y-1.5">
        {rows.map(({ p, score, called, won }, i) => (
          <li key={p.id} style={{ animationDelay: `${120 + i * 70}ms` }} className={`anim-rise flex items-center gap-3 rounded-2xl px-3 py-2 ${p.id === view.you ? "bg-white/15" : "bg-black/25"}`}>
            <Avatar look={p.look} size="sm" mood={score < 0 ? "sad" : "happy"} />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate font-bold">{p.id === view.you ? "You" : p.name}</p>
              <p className="text-xs font-semibold text-muted">
                Called {called}, won {won}
              </p>
            </div>
            <span className={`font-bold tabular-nums ${score < 0 ? "text-bad" : "text-good"}`}>{score < 0 ? "−1" : `+${score}`}</span>
            <span className="w-10 text-right text-xl font-bold tabular-nums">{p.total}</span>
          </li>
        ))}
      </ul>
      <div className="sticky -bottom-2 -mx-1 bg-[linear-gradient(0deg,#171c4e_85%,transparent)] px-1 pb-3 pt-4">
      <button className="btn btn-primary w-full overflow-hidden" disabled={iAmReady} onClick={() => act({ type: "advance" })} data-pad-default>
        <span className="absolute inset-0 origin-left bg-black/15 transition-transform duration-300" style={{ transform: `scaleX(${progress})` }} />
        <span className="relative">{iAmReady ? "Waiting for others…" : lastRound ? "See final scores" : "Next round"}</span>
      </button>
      </div>
    </Sheet>
  );
}
