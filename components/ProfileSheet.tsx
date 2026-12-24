"use client";

import { defaultLook } from "@/lib/game/look";
import { Avatar } from "./Avatar";
import { useCosmetics } from "./CosmeticsProvider";
import { Icon } from "./Icon";
import { XpBar } from "./LevelBadge";
import { NameField } from "./NameField";
import { Sheet } from "./Sheet";
import { useZonto } from "./ZontoProvider";

export function ProfileSheet({ open, onClose, onDesign, onAchievements }: { open: boolean; onClose: () => void; onDesign: () => void; onAchievements: () => void }) {
  const { stats, xp, savedLook, guest } = useCosmetics();
  const zonto = useZonto();
  const percent = (a: number, b: number) => (b > 0 ? `${Math.round((100 * a) / b)}%` : "–");
  const cells: [string, string | number][] = [
    ["Games", stats.games],
    ["Wins", stats.wins],
    ["Win rate", percent(stats.wins, stats.games)],
    ["Calls hit", percent(stats.spotOn, stats.rounds)],
    ["Best score", stats.games ? stats.bestScore : "–"],
    ["Best streak", stats.bestStreak || "–"],
  ];
  return (
    <Sheet open={open} title="Your blob" onClose={onClose}>
      <div className="space-y-5 pb-2">
        <div className="flex items-center gap-4">
          <button onClick={onDesign} aria-label="Change your blob" className="relative">
            <Avatar look={savedLook ?? defaultLook(0)} size="xl" className="!size-20 ![font-size:5rem]" />
            <span className="icon-btn !absolute -bottom-1 -right-2 !size-8 !rounded-full">
              <Icon name="brush" className="size-4" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <XpBar xp={xp} />
          </div>
        </div>
        <NameField />
        <dl className="grid grid-cols-3 gap-2">
          {cells.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse rounded-2xl bg-black/25 px-2 py-2.5 text-center">
              <dt className="text-xs font-semibold text-muted">{label}</dt>
              <dd className="text-xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {zonto.status === "signedIn" ? (
          <div className="space-y-3">
            <button className="btn btn-ghost w-full" onClick={onAchievements}>
              <Icon name="trophy" /> Achievements
            </button>
            <p className="text-center text-sm text-muted">
              Signed in as <b className="text-ink">{zonto.player?.gamertag}</b> ·{" "}
              <button onClick={zonto.signOut} className="min-h-10 font-semibold underline underline-offset-4">
                Sign out
              </button>
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button className="btn btn-second w-full" onClick={zonto.signIn}>
              Sign in with Zonto
            </button>
            <p className="text-center text-sm text-muted">{guest ? "Your progress is saved on this device. Sign in to take it anywhere and earn achievements." : ""}</p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
