"use client";

import type { PublicPlayer } from "@/lib/game/types";
import { Avatar, type Mood } from "./Avatar";
import { EmoteBubble } from "./Emote";
import { TurnTimer } from "./TurnTimer";

export function DealerBadge() {
  return (
    <span title="Dealer" className="grid size-5 place-items-center rounded-full bg-white text-[0.65rem] font-black text-black shadow">
      D
    </span>
  );
}

type Tone = "none" | "short" | "exact" | "over";
const TONES: Record<Tone, string> = {
  none: "text-white/70",
  short: "text-accent",
  exact: "text-good",
  over: "text-bad",
};

/** Tricks won against tricks called: amber while short, green when exact, red once it's gone wrong. */
export function Tally({ player, phase, className = "" }: { player: { call: number | null; tricks: number }; phase: string; className?: string }) {
  const { call, tricks } = player;
  const counting = phase === "Play" || phase === "Recap";
  const tone: Tone = call === null ? "none" : !counting || tricks < call ? "short" : tricks === call ? "exact" : "over";
  return (
    <span className={`plate rounded-full px-2.5 py-0.5 font-bold leading-tight tabular-nums ${TONES[tone]} ${className}`}>
      {call === null ? "–" : counting ? `${tricks}/${call}` : call}
    </span>
  );
}

interface Props {
  player: PublicPlayer;
  serverNow: number;
  turn: boolean;
  countdown: number | null;
  dealer: boolean;
  phase: string;
  gulp: boolean;
  mood?: Mood;
  /** Tighter layout for a full table. */
  small: boolean;
  ref?: React.Ref<HTMLDivElement>;
}

/** An opponent sitting at the far edge of the table. */
export function Seat({ player, serverNow, turn, countdown, dealer, phase, gulp, mood, small, ref }: Props) {
  const calling = phase === "Call";
  return (
    <div className="relative flex min-w-0 flex-1 flex-col items-center" aria-label={`${player.name}${turn ? ", playing now" : ""}`}>
      <div ref={ref} className={`relative ${gulp ? "anim-gulp" : ""}`}>
        <div className={`relative rounded-full ${turn ? "anim-ring" : ""}`}>
          <Avatar look={player.look} size={small ? "md" : "lg"} mood={mood} className={turn ? "anim-jiggle" : ""} />
        </div>
        <EmoteBubble emote={player.emote} serverNow={serverNow} className="-left-3 -top-2" />
        {dealer && (
          <span className="absolute -right-1.5 -top-1">
            <DealerBadge />
          </span>
        )}
        {calling && player.call !== null && (
          <span className="anim-pop absolute -right-4 bottom-0 rounded-xl rounded-bl-sm bg-cream px-2 text-lg font-bold leading-snug text-[#2a1630] shadow-md" aria-hidden>
            {player.call}
          </span>
        )}
      </div>
      <div className="plate relative z-10 -mt-1.5 flex max-w-full flex-col items-center rounded-xl px-1.5 py-0.5">
        <p className={`max-w-full truncate font-bold leading-tight ${small ? "text-[0.65rem]" : "text-xs"} ${turn ? "text-accent" : ""}`}>{small && player.bot ? player.name.split(" ")[0] : player.name}</p>
        {player.away && <p className="text-[0.6rem] font-bold leading-none text-muted">Away</p>}
      </div>
      <div className="mt-1 flex h-6 items-center gap-1">
        {countdown !== null ? <TurnTimer left={countdown} /> : <Tally player={player} phase={phase} className="text-sm" />}
      </div>
    </div>
  );
}
