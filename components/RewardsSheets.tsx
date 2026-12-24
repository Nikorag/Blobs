"use client";

import { useRef } from "react";
import { play } from "@/lib/client/audio";
import { centreOf, sparkle } from "@/lib/client/fx";
import { vibrate } from "@/lib/client/identity";
import { dailyReady, GIFTS, localDay, questsFor } from "@/lib/progress/progress";
import { useCosmetics } from "./CosmeticsProvider";
import { Coin, Icon } from "./Icon";
import { Sheet } from "./Sheet";

function celebrate(el: Element | null) {
  const at = centreOf(el);
  sparkle(at.x, at.y, "#ffd75a", 26);
  play("coin");
  vibrate([20, 30, 40]);
}

export function DailySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { daily, claimDaily } = useCosmetics();
  const gift = useRef<HTMLImageElement>(null);
  if (!open) return null;
  const ready = dailyReady(daily, localDay());
  // The day being offered, or the one just taken.
  const today = (ready ? daily.count : daily.count - 1) % GIFTS.length;
  return (
    <Sheet open title="Daily gift" onClose={onClose}>
      <div className="pb-2">
        <div className="relative mx-auto grid size-44 place-items-center">
          {ready && <div aria-hidden className="rays absolute -inset-6" />}
          {/* eslint-disable-next-line @next/next/no-img-element -- static sprite */}
          <img ref={gift} src="/art/gift.webp" alt="" className={`relative size-36 ${ready ? "anim-bob" : "opacity-60 grayscale-50"}`} />
        </div>
        <ol className="mt-3 grid grid-cols-7 gap-1.5">
          {GIFTS.map((coins, i) => {
            const taken = i < today || (i === today && !ready);
            return (
              <li key={i} aria-label={`Gift ${i + 1}: ${coins} coins${taken ? ", taken" : ""}`} className={`flex flex-col items-center gap-0.5 rounded-xl py-2 text-sm font-bold ${i === today && ready ? "bg-accent text-accent-ink" : "bg-black/25"} ${taken ? "opacity-60" : ""}`}>
                {taken ? <Icon name="check" className="size-5 text-good" /> : <Coin />}
                <span className="tabular-nums">{coins}</span>
              </li>
            );
          })}
        </ol>
        <button
          className="btn btn-primary mt-5 w-full"
          disabled={!ready}
          onClick={() => {
            claimDaily();
            celebrate(gift.current);
          }}
        >
          {ready ? (
            <>
              Collect {GIFTS[today]} <Coin className="size-6" />
            </>
          ) : (
            "Come back tomorrow"
          )}
        </button>
        <p className="mt-3 text-center text-sm text-muted">Miss a day? You&apos;ll carry on from where you left off.</p>
      </div>
    </Sheet>
  );
}

export function QuestsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { quests, claimQuest } = useCosmetics();
  if (!open) return null;
  return (
    <Sheet open title="Today's quests" onClose={onClose}>
      <ul className="space-y-2.5 pb-2">
        {questsFor(quests, localDay()).map((q) => {
          const done = q.progress >= q.goal;
          return (
            <li key={q.id} className="flex items-center gap-3 rounded-2xl bg-black/25 p-3.5">
              <div className="min-w-0 flex-1">
                <p className={`font-bold ${q.claimed ? "text-muted line-through" : ""}`}>{q.title}</p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/40">
                    <div className={`h-full origin-left rounded-full ${done ? "bg-good" : "bg-accent"}`} style={{ transform: `scaleX(${q.progress / q.goal})` }} />
                  </div>
                  <span className="text-sm font-bold tabular-nums text-muted">
                    {q.progress}/{q.goal}
                  </span>
                </div>
              </div>
              {q.claimed ? (
                <Icon name="check" className="size-8 text-good" />
              ) : (
                <button
                  disabled={!done}
                  aria-label={`${done ? "Collect" : "Worth"} ${q.coins} coins`}
                  onClick={(e) => {
                    claimQuest(q.id);
                    celebrate(e.currentTarget);
                  }}
                  className={`btn !min-h-11 !px-3 tabular-nums ${done ? "btn-primary" : "btn-ghost"}`}
                >
                  {q.coins} <Coin />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="pb-2 text-center text-sm text-muted">Finish games to make progress. New quests every day.</p>
    </Sheet>
  );
}
