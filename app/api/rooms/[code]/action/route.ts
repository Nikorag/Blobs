import { applyAction, BOARD_ACTIONS, GameError, isBoardHost, toView } from "@/lib/game/engine";
import type { Action } from "@/lib/game/types";
import { errorResponse, ForbiddenError, notFound, playerIdFrom, readJson } from "@/lib/server/http";
import { claimSeat, nudgeTurn, playBotTurn, syncBotMemory } from "@/lib/server/bots";
import { mutateRoom, normaliseCode } from "@/lib/server/store";

const ACTION_TYPES = ["rename", "ready", "look", "emote", "kick", "addBot", "blindLast", "botTurn", "nudge", "back", "start", "call", "play", "advance", "reset", "leave"];

export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/action">) {
  try {
    const { code } = await ctx.params;
    const body = await readJson(request);
    const playerId = playerIdFrom(request);
    const action = body.action as Action | undefined;
    if (!action || !ACTION_TYPES.includes(action.type)) throw new GameError("Unknown action");

    const now = Date.now();
    // Set when the caller is the board that runs this table, which gets the spectator view back.
    let asBoard = false;
    const outcome = await mutateRoom(normaliseCode(code), (room) => {
      asBoard = false;
      if (!room.players.some((p) => p.id === playerId)) {
        if (!isBoardHost(room, playerId) || !BOARD_ACTIONS.includes(action.type)) throw new ForbiddenError("You are not in this room");
        asBoard = true;
      }
      if (action.type === "botTurn") return playBotTurn(room, playerId, now);
      if (action.type === "nudge") return nudgeTurn(room, playerId, now);
      if (action.type === "back") return claimSeat(room, playerId);
      applyAction(room, playerId, action, { now, rng: Math.random });
      if (action.type === "call" || action.type === "play") claimSeat(room, playerId);
      syncBotMemory(room);
    });
    if (!outcome) return notFound();
    return Response.json({ view: toView(outcome.room, asBoard ? "" : playerId, now) });
  } catch (err) {
    return errorResponse(err);
  }
}
