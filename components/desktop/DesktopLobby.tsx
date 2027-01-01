"use client";

import { inviteUrl, siteOrigin } from "@/lib/client/app";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/lib/game/engine";
import type { Action, Difficulty, PublicPlayer, RoomView } from "@/lib/game/types";
import { Avatar } from "../Avatar";
import { BLIND_HINT, BLIND_LABEL } from "../BlindSwitch";
import { Icon } from "../Icon";
import { Logo } from "../Logo";
import { QRCode } from "../QRCode";

const LEVELS: Difficulty[] = ["easy", "normal", "hard"];

/** What the table is waiting for, or null once it can start. */
export function waitingFor(players: PublicPlayer[]): string | null {
  const people = players.filter((p) => !p.bot);
  if (people.length === 0) return "Waiting for someone to join from a phone";
  if (players.length < MIN_PLAYERS) return "Waiting for one more player. Add a CPU to play now";
  const slow = people.filter((p) => !p.ready && !p.isHost);
  if (slow.length === 0) return null;
  return slow.length === 1 ? `Waiting for ${slow[0].name} to tap ready` : `Waiting for ${slow.length} players to tap ready`;
}

interface Props {
  view: RoomView;
  /** This screen created the table, so it can change who is playing and start the game. */
  hosting: boolean;
  act: (action: Action) => void;
  onRemove: (player: PublicPlayer) => void;
}

export function DesktopLobby({ view, hosting, act, onRemove }: Props) {
  const waiting = waitingFor(view.players);
  const host = view.players.find((p) => p.isHost);
  const full = view.players.length >= MAX_PLAYERS;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[40rem_minmax(0,1fr)] gap-10">
      <section className="glass flex flex-col items-center justify-between rounded-[2.500rem] px-8 py-7 text-center" aria-label="Join from your phone">
        <Logo compact />
        <h1 className="text-4xl font-bold">Scan with your phone to play</h1>
        <QRCode value={inviteUrl(view.code)} label={`QR code to join game ${view.code}`} className="w-[25rem]" />
        <p className="text-2xl leading-snug text-white/85">
          or go to <b className="text-ink">{siteOrigin().replace(/^https?:\/\//, "")}</b>,<br />tap <b className="text-ink">Play with friends</b> and enter
        </p>
        <p className="text-[7.500rem] font-black leading-none tracking-[0.2em] text-accent [text-indent:0.2em]" aria-label={`Game code ${[...view.code].join(" ")}`}>{view.code}</p>
      </section>

      <section className="flex min-h-0 flex-col gap-6" aria-label="Players">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-4xl font-bold">Players</h2>
          <span className="text-3xl font-semibold text-muted">{view.players.length} of {MAX_PLAYERS}</span>
        </div>
        <ul className="grid min-h-0 flex-1 grid-cols-2 grid-rows-4 gap-4">
          {Array.from({ length: MAX_PLAYERS }, (_, i) => {
            const p = view.players[i];
            if (!p) {
              return (
                <li key={i} className="grid place-items-center rounded-3xl border-3 border-dashed border-white/20 bg-black/15 text-2xl font-semibold text-white/50">
                  Empty seat
                </li>
              );
            }
            return (
              <li key={p.id} className="glass anim-pop flex min-w-0 items-center gap-4 rounded-3xl px-5">
                <Avatar look={p.look} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-3xl font-bold">{p.name}</p>
                  <p className={`text-2xl font-semibold ${p.isHost ? "text-accent" : p.bot || !p.ready ? "text-muted" : "text-good"}`}>
                    {p.isHost ? "Host" : p.bot ? <span className="capitalize">CPU · {p.bot}</span> : p.ready ? "Ready" : "Not ready yet"}
                  </p>
                </div>
                {hosting && (
                  <button onClick={() => onRemove(p)} aria-label={`Remove ${p.name}`} className="icon-btn !size-14 !rounded-2xl">
                    <Icon name="close" className="size-7" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {hosting ? (
          <>
            <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-center gap-5">
              <span className="px-1 text-3xl font-bold">Add CPU</span>
              {LEVELS.map((level) => (
                <button key={level} disabled={full} onClick={() => act({ type: "addBot", level })} className="btn btn-ghost !min-h-18 !rounded-3xl !text-3xl capitalize">
                  <Icon name="plus" className="size-7" /> {level}
                </button>
              ))}
            </div>
            <button role="switch" aria-checked={view.blindLast} onClick={() => act({ type: "blindLast", on: !view.blindLast })} className="btn btn-ghost !flex !min-h-18 !justify-start !gap-5 !rounded-3xl !px-6 text-left">
              <span className="text-3xl font-bold">{BLIND_LABEL}</span>
              <span className="min-w-0 flex-1 truncate text-2xl font-medium text-white/75">{BLIND_HINT}</span>
              <span className={`text-3xl font-bold ${view.blindLast ? "text-good" : "text-white/70"}`}>{view.blindLast ? "On" : "Off"}</span>
            </button>
            <button data-pad-default disabled={waiting !== null} onClick={() => act({ type: "start" })} className="btn btn-primary !min-h-26 !rounded-[2rem] !text-4xl disabled:!opacity-100 disabled:!bg-none disabled:!bg-white/10 disabled:!text-3xl disabled:!text-white/85 disabled:!shadow-none">
              {waiting ?? <><Icon name="play" className="size-10" /> Start game</>}
            </button>
          </>
        ) : (
          <p className="rounded-[2rem] bg-white/10 px-6 py-8 text-center text-3xl font-semibold text-white/85">
            {waiting ?? (host ? `Everyone is ready. ${host.name} can start the game` : "Everyone is ready")}
          </p>
        )}
      </section>
    </div>
  );
}
