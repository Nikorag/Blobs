import { createBoardRoom, createRoom } from "@/lib/game/engine";
import { errorResponse, playerIdFrom, readJson } from "@/lib/server/http";
import { CREATE_LIMIT, rateLimit } from "@/lib/server/rateLimit";
import { randomCode, store } from "@/lib/server/store";

/** Create a room with the caller as host. With `board: true` the caller is The Board: it runs the table but takes no seat. */
export async function POST(request: Request) {
  try {
    const limited = await rateLimit(request, "create", CREATE_LIMIT);
    if (limited) return limited;
    const body = await readJson(request);
    const playerId = playerIdFrom(request);
    const name = typeof body.name === "string" ? body.name : "";
    for (let attempt = 0; attempt < 10; attempt++) {
      const room = body.board === true ? createBoardRoom(randomCode(), playerId, Date.now()) : createRoom(randomCode(), playerId, name, Date.now());
      // A board also gets its public id, so it can tell from any view whether it still runs the table.
      if (await store.put(room, 0)) return Response.json({ code: room.code, ...(room.boardHost && { hostId: room.hostId }) });
    }
    return Response.json({ error: "Couldn't allocate a room, try again" }, { status: 503 });
  } catch (err) {
    return errorResponse(err);
  }
}
