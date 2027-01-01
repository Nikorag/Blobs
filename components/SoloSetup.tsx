"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { randomName } from "@/lib/client/identity";
import { HUES, type Look, randomLook } from "@/lib/game/look";
import type { Difficulty } from "@/lib/game/types";
import { createSoloGame } from "@/lib/solo/create";
import { useSoloSave, writeSolo } from "@/lib/solo/save";
import { Avatar } from "./Avatar";
import { BlindSwitch } from "./BlindSwitch";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

const LEVELS: { id: Difficulty; label: string }[] = [
  { id: "easy", label: "Easy" },
  { id: "normal", label: "Normal" },
  { id: "hard", label: "Hard" },
];
const MIN = 1;
const MAX = 6;
const KEY = "blobs:solo-setup";
const BLIND_KEY = "blobs:solo-blind";

interface Rival {
  name: string;
  look: Look;
}

function makeRivals(playerName: string, myColor: number): Rival[] {
  // No two share a first word: that's all there's room for at a full table.
  const names = new Map<string, string>([[playerName.split(" ")[0], playerName]]);
  while (names.size <= MAX) {
    const name = randomName();
    const first = name.split(" ")[0];
    if (!names.has(first)) names.set(first, name);
  }
  return [...names.values()].slice(1).map((name, i) => ({ name, look: randomLook((myColor + 1 + i) % HUES.length) }));
}

/** The line-up chosen last time, or a gentle start for a first game. */
function lastLevels(): Difficulty[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(saved) && saved.length >= MIN && saved.length <= MAX && saved.every((l) => LEVELS.some(({ id }) => id === l))) return saved as Difficulty[];
  } catch {
    // fall through
  }
  return ["easy", "easy", "normal"];
}

function lastBlind(): boolean {
  try {
    return localStorage.getItem(BLIND_KEY) === "1";
  } catch {
    return false;
  }
}

/** Choose how many computer opponents to face and how sharp each one is, then deal. */
export function SoloSetup({ open, onClose, playerName, look }: { open: boolean; onClose: () => void; playerName: string; look: Look }) {
  const router = useRouter();
  const save = useSoloSave();
  const [levels, setLevels] = useState<Difficulty[]>(lastLevels);
  const [blindLast, setBlindLast] = useState(lastBlind);
  // Rivals are picked when the sheet mounts so they stay put while you adjust the line-up.
  const [rivals] = useState(() => makeRivals(playerName, look.color));
  const replacing = save !== null && save.room.phase !== "End";

  function deal() {
    try {
      localStorage.setItem(KEY, JSON.stringify(levels));
      localStorage.setItem(BLIND_KEY, blindLast ? "1" : "0");
    } catch {
      // not remembered
    }
    writeSolo(createSoloGame({ name: playerName, look, blindLast, bots: levels.map((level, i) => ({ ...rivals[i], level })) }));
    router.push("/solo");
  }

  return (
    <Sheet open={open} title="Play vs CPU" onClose={onClose}>
      <div className="space-y-3 pb-2">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-muted">Opponents</span>
          <div className="flex items-center gap-3">
            <button className="icon-btn !size-10" aria-label="Fewer opponents" disabled={levels.length <= MIN} onClick={() => setLevels((l) => l.slice(0, -1))}>
              <Icon name="minus" className="size-5" />
            </button>
            <span className="w-5 text-center text-xl font-bold tabular-nums" aria-live="polite">
              {levels.length}
            </span>
            <button className="icon-btn !size-10" aria-label="More opponents" disabled={levels.length >= MAX} onClick={() => setLevels((l) => [...l, l[l.length - 1]])}>
              <Icon name="plus" className="size-5" />
            </button>
          </div>
        </div>
        <ul className="space-y-2">
          {levels.map((level, i) => (
            <li key={rivals[i].name} className="flex items-center gap-2.5 rounded-2xl bg-black/25 p-2.5">
              <Avatar look={rivals[i].look} />
              <p className="min-w-0 flex-1 text-sm font-bold leading-tight">{rivals[i].name}</p>
              <div role="radiogroup" aria-label={`${rivals[i].name} difficulty`} className="flex rounded-xl bg-black/30 p-1">
                {LEVELS.map((l) => (
                  <button
                    key={l.id}
                    role="radio"
                    aria-checked={level === l.id}
                    onClick={() => setLevels((cur) => cur.map((v, idx) => (idx === i ? l.id : v)))}
                    className={`min-h-10 rounded-lg px-2.5 text-sm font-bold ${level === l.id ? "bg-accent text-accent-ink" : "text-muted"}`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">Easy plays on instinct, Normal counts cards, and Hard thinks through the whole round.</p>
        <BlindSwitch on={blindLast} onChange={setBlindLast} />
        <div className="sticky -bottom-2 -mx-1 bg-[linear-gradient(0deg,#171c4e_85%,transparent)] px-1 pb-3 pt-4">
          <button className="btn btn-primary w-full" onClick={deal} disabled={!playerName.trim()}>
            Deal me in
          </button>
        </div>
        {replacing && <p className="text-center text-sm font-semibold text-bad">This replaces the game you have in progress.</p>}
      </div>
    </Sheet>
  );
}
