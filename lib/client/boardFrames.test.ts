import { describe, expect, it } from "vitest";
import { applyAction, createRoom, joinRoom, toView } from "@/lib/game/engine";
import type { Room, RoomView } from "@/lib/game/types";
import { boardFrames, HOLD } from "./boardFrames";

const ctx = { now: 0, rng: Math.random };

function start(n: number): Room {
  const room = createRoom("ABCD", "p0", "P0", 0);
  for (let i = 1; i < n; i++) {
    joinRoom(room, `p${i}`, `P${i}`);
    applyAction(room, `p${i}`, { type: "ready", ready: true }, ctx);
  }
  applyAction(room, "p0", { type: "start" }, ctx);
  return room;
}

function step(room: Room) {
  if (room.phase === "Recap") return room.players.forEach((p) => applyAction(room, p.id, { type: "advance" }, ctx));
  const p = room.players[room.turnIdx];
  const mine = toView(room, p.id, 0);
  if (room.phase === "Call") applyAction(room, p.id, { type: "call", value: mine.forbiddenCall === 0 ? 1 : 0 }, ctx);
  else applyAction(room, p.id, { type: "play", card: mine.playable[0] }, ctx);
}

const board = (room: Room) => structuredClone(toView(room, "", 0));
const moves = (v: RoomView) => v.players.reduce((sum, p) => sum + (p.call === null ? 0 : 1) + (v.cardsThisRound - p.handCount), 0);

describe("boardFrames", () => {
  it.each([1, 2, 3, 5, 9])("shows every call, card and trick once, however late it looks (every %i moves)", (gap) => {
    const room = start(4);
    let seen = board(room);
    while (room.phase !== "End") {
      const round = room.roundNumber;
      for (let i = 0; i < gap && (room.phase as string) !== "Recap"; i++) step(room);
      const next = board(room);
      let before = seen;
      for (const { view, hold } of boardFrames(seen, next)) {
        expect(moves(view) - moves(before)).toBe(view.phase === "Recap" ? 0 : 1);
        if (view.phase !== "Recap" && moves(view) > 4 && view.trick.length === 0) {
          expect(hold).toBe(HOLD.trick);
          expect(view.lastTrick?.cards).toHaveLength(4);
          expect(view.turnId).toBe(view.lastTrick?.winnerId);
        }
        // Scores must not give the result away before the last trick has been seen.
        if (view.phase !== "Recap") expect(view.players.map((p) => p.total)).toEqual(seen.players.map((p) => p.total));
        before = view;
      }
      expect(before).toEqual(next);
      seen = next;
      if (room.phase === "Recap") {
        step(room);
        expect(room.roundNumber).toBe(round + 1);
        expect(boardFrames(seen, board(room))).toHaveLength(1);
        seen = board(room);
      }
    }
  });

  it("jumps straight to the present when it can't know what it missed", () => {
    const room = start(3);
    const before = board(room);
    for (let i = 0; i < 6; i++) step(room);
    const next = board(room);
    expect(boardFrames(null, next).map((f) => f.view)).toEqual([next]);
    delete next.played; // a server from before this existed
    expect(boardFrames(before, next).map((f) => f.view)).toEqual([next]);
  });

  it("only sends the finished tricks to the Board", () => {
    const room = start(3);
    expect(toView(room, "p0", 0)).not.toHaveProperty("played");
    expect(toView(room, "", 0)).toHaveProperty("played");
  });
});
