import type { PublicPlayer, RoomView } from "@/lib/game/types";

/** One moment to show on The Board, and the least time (ms) to leave it up before the next. */
export interface Frame {
  view: RoomView;
  hold: number;
}

export const HOLD = { call: 450, card: 450, trick: 1500, recap: 3000 };

/** Further behind than this (the TV was asleep, say) and it is better to jump to now. */
const MAX_FRAMES = 24;

const inRound = (v: RoomView) => v.phase === "Call" || v.phase === "Play";
/** Every card played this round, in order. */
const cardsOf = (v: RoomView) => [...(v.played ?? []).flatMap((t) => t.cards), ...v.trick];

/**
 * The Board polls, so several moves can arrive at once. This works out the moments in between, so
 * the room sees each call and card land in turn, and every finished trick with its winner.
 */
export function boardFrames(prev: RoomView | null, next: RoomView): Frame[] {
  const now: Frame = { view: next, hold: next.phase === "Recap" && prev?.phase !== "Recap" ? HOLD.recap : 0 };
  if (!prev || prev.roundNumber !== next.roundNumber || !inRound(prev) || !(inRound(next) || next.phase === "Recap")) return [now];

  const seats = next.players.map((p) => p.id);
  const n = seats.length;
  const after = (id: string) => seats[(seats.indexOf(id) + 1) % n];
  const played = next.played ?? [];
  const cards = cardsOf(next);
  const seen = cardsOf(prev).length;
  // An older server, or a game that began on one, can't say what happened in between.
  if (played.length !== next.players.reduce((sum, p) => sum + p.tricks, 0)) return [now];

  const totals = new Map(prev.players.map((p) => [p.id, p.total]));
  const at = (view: Partial<RoomView>, player: (p: PublicPlayer) => Partial<PublicPlayer>): RoomView => ({
    ...next,
    history: prev.history,
    recapAt: null,
    ...view,
    players: next.players.map((p) => ({ ...p, total: totals.get(p.id) ?? p.total, ...player(p) })),
  });

  const frames: Frame[] = [];

  const first = after(next.dealerId ?? seats[n - 1]);
  const order = seats.map((_, i) => seats[(seats.indexOf(first) + i) % n]);
  const called = (v: RoomView) => order.filter((id) => v.players.find((p) => p.id === id)?.call != null).length;
  for (let k = called(prev) + 1; k <= called(next); k++) {
    const known = new Set(order.slice(0, k));
    const all = k === n;
    frames.push({
      hold: HOLD.call,
      view: at({ phase: all ? "Play" : "Call", turnId: all ? first : order[k], trick: [], lastTrick: null, played: [] }, (p) => ({
        call: known.has(p.id) ? p.call : null,
        tricks: 0,
        handCount: next.cardsThisRound,
      })),
    });
  }

  for (let done = seen + 1; done <= cards.length; done++) {
    const complete = Math.floor(done / n);
    const onTable = cards.slice(complete * n, done);
    const last = onTable.length === 0 ? played[complete - 1] : null;
    frames.push({
      hold: last ? HOLD.trick : HOLD.card,
      view: at({ phase: "Play", turnId: last ? last.winnerId : after(cards[done - 1].playerId), trick: onTable, lastTrick: last, played: played.slice(0, complete) }, (p) => ({
        tricks: played.slice(0, complete).filter((t) => t.winnerId === p.id).length,
        handCount: next.cardsThisRound - cards.slice(0, done).filter((c) => c.playerId === p.id).length,
      })),
    });
  }

  if (frames.length === 0 || frames.length > MAX_FRAMES) return [now];
  // The last moment is the present, unless the round has since finished.
  if (next.phase === "Recap") frames.push(now);
  else frames[frames.length - 1].view = next;
  return frames;
}

/** Play faster the further behind we are, so the Board always catches up. */
export function pace(queuedMs: number): number {
  return queuedMs > 9000 ? 0.35 : queuedMs > 4500 ? 0.6 : 1;
}
