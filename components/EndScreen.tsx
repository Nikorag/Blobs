"use client";

import Link from "next/link";
import { useEffect } from "react";
import { duckMusic, play } from "@/lib/client/audio";
import { confetti } from "@/lib/client/fx";
import { vibrate } from "@/lib/client/identity";
import type { RoomHandle } from "@/lib/client/roomHandle";
import { useMusic } from "@/lib/client/useMusic";
import { useGamePayout } from "@/lib/cosmetics/useGamePayout";
import type { PublicPlayer, RoomView } from "@/lib/game/types";
import { Avatar } from "./Avatar";
import { Coin, Icon } from "./Icon";
import { XpBar } from "./LevelBadge";
import { Scoreboard } from "./ScoresSheet";
import { TableRoom } from "./TableRoom";

const PLINTHS = ["h-24 bg-[linear-gradient(180deg,#ffd75a,#c98a12)]", "h-16 bg-[linear-gradient(180deg,#cfd6f5,#7f88bd)]", "h-11 bg-[linear-gradient(180deg,#e9a06a,#9a5a2c)]"];

export function EndScreen({ room, view }: { room: RoomHandle; view: RoomView }) {
  useMusic("menu");
  const ranked = [...view.players].sort((a, b) => b.total - a.total);
  // Players level on points share a place.
  const placeOf = (p: PublicPlayer) => ranked.findIndex((q) => q.total === p.total);
  const best = ranked[0].total;
  const winners = ranked.filter((p) => p.total === best);
  const iWon = winners.some((w) => w.id === view.you);
  const isHost = view.hostId === view.you;
  const payout = useGamePayout(view);
  const levelledUp = (payout?.levels ?? 0) > 0;

  useEffect(() => {
    duckMusic(iWon ? 2.4 : 1.6);
    play(iWon ? "gameWin" : "gameLose");
    if (!iWon) return;
    confetti();
    vibrate([100, 50, 100, 50, 300]);
  }, [iWon]);

  useEffect(() => {
    if (levelledUp) play("unlock", { delay: 1.8 });
  }, [levelledUp]);

  const names = winners.map((w) => (w.id === view.you ? "You" : w.name)).join(" & ");
  // Second, first, third: the usual podium order.
  const podium = [ranked[1], ranked[0], ranked[2]].filter((p): p is PublicPlayer => !!p);
  const rest = ranked.slice(3);

  return (
    <TableRoom>
      <main className="safe-top safe-bottom mx-auto flex min-h-dvh w-full max-w-md flex-col px-5">
        <section className="relative flex flex-col items-center pt-2 text-center">
          {iWon && <div aria-hidden className="rays absolute -top-10 size-80" />}
          {/* eslint-disable-next-line @next/next/no-img-element -- static sprite */}
          {iWon && <img src="/art/trophy.webp" alt="" className="anim-pop relative size-32" />}
          <h1 className={`anim-pop relative font-bold leading-tight [text-shadow:0_2px_10px_#000a] ${iWon ? "text-4xl text-accent" : "mt-6 text-3xl"}`}>
            {winners.length > 1 ? `${names} tie it!` : iWon ? "You win!" : `${names} wins`}
          </h1>
        </section>

        <ol className="mt-6 flex items-end justify-center gap-2" aria-label="Podium">
          {podium.map((p) => {
            const place = placeOf(p);
            return (
              <li key={p.id} className="anim-rise flex min-w-0 flex-1 flex-col items-center" style={{ animationDelay: `${(2 - Math.min(place, 2)) * 180}ms` }}>
                <Avatar look={p.look} size="lg" mood={place === 0 ? "happy" : undefined} className={place === 0 ? "anim-jiggle" : ""} />
                <p className="mt-1.5 max-w-full truncate text-sm font-bold [text-shadow:0_1px_4px_#000]">{p.id === view.you ? "You" : p.name}</p>
                <div className={`mt-1 flex w-full flex-col items-center justify-center rounded-t-2xl text-[#2a1630] shadow-[inset_0_2px_0_rgb(255_255_255/0.6)] ${PLINTHS[Math.min(place, 2)]}`}>
                  <span className="text-2xl font-bold leading-none tabular-nums">{p.total}</span>
                  <span className="text-xs font-bold">{["1st", "2nd", "3rd"][Math.min(place, 2)]}</span>
                </div>
              </li>
            );
          })}
        </ol>

        {rest.length > 0 && (
          <ol className="mt-2 space-y-1.5" start={4}>
            {rest.map((p) => (
              <li key={p.id} className="plate flex items-center gap-3 rounded-2xl px-3 py-1.5">
                <span className="w-5 text-center font-bold text-muted">{placeOf(p) + 1}</span>
                <Avatar look={p.look} size="sm" />
                <span className="min-w-0 flex-1 truncate font-bold">{p.id === view.you ? "You" : p.name}</span>
                <span className="text-lg font-bold tabular-nums">{p.total}</span>
              </li>
            ))}
          </ol>
        )}

        {payout && (
          <section className="glass anim-rise mt-4 rounded-3xl p-4" style={{ animationDelay: "500ms" }} aria-label="Rewards">
            <div className="mb-3 flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5 text-lg">
                +{payout.coins} <Coin className="size-6" />
              </span>
              <span className="text-lg text-accent">+{payout.xp} XP</span>
            </div>
            <XpBar xp={payout.to} />
            {levelledUp && (
              <p className="anim-pop mt-3 flex items-center justify-center gap-1.5 rounded-2xl bg-accent px-3 py-1.5 font-bold text-accent-ink">
                Level up! +{payout.bonus} <Coin />
              </p>
            )}
          </section>
        )}

        <details className="glass mt-3 rounded-3xl p-4">
          <summary className="cursor-pointer font-bold">Round by round</summary>
          <div className="mt-3">
            <Scoreboard view={view} />
          </div>
        </details>

        <div className="mt-auto space-y-3 pt-5">
          {isHost ? (
            <button className="btn btn-primary w-full" disabled={room.busy} onClick={() => room.act({ type: "reset" })}>
              Play again
            </button>
          ) : (
            <p className="text-center text-sm font-semibold text-white/85">Waiting for the host to start another game…</p>
          )}
          <Link href="/" className="btn btn-ghost w-full">
            <Icon name="home" /> Home
          </Link>
        </div>
      </main>
    </TableRoom>
  );
}
