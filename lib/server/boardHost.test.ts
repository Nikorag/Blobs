import { beforeEach, describe, expect, it } from "vitest";
import { POST as createRoom } from "@/app/api/rooms/route";
import { POST as act } from "@/app/api/rooms/[code]/action/route";
import { POST as join } from "@/app/api/rooms/[code]/join/route";
import { GET as poll } from "@/app/api/rooms/[code]/route";
import type { Action, RoomView } from "@/lib/game/types";
import { publicIdFor, SECRET_HEADER } from "./http";
import { mutateRoom } from "./store";

const BOARD = "board-secret-00000001";
const ANN = "phone-secret-ann-0001";
const BEN = "phone-secret-ben-0001";
let ip = 0;
beforeEach(() => void (ip += 1)); // a fresh caller each time, so rate limits never interfere

const ctx = (code: string) => ({ params: Promise.resolve({ code }) }) as never;
const headers = (secret: string | null) => ({ "Content-Type": "application/json", "x-forwarded-for": `7.7.7.${ip}`, ...(secret ? { [SECRET_HEADER]: secret } : {}) });
const post = (path: string, secret: string | null, body: unknown) => new Request(`http://t${path}`, { method: "POST", headers: headers(secret), body: JSON.stringify(body) });

const newRoom = async (secret: string, body: unknown) => (await (await createRoom(post("/api/rooms", secret, body))).json()).code as string;
const sit = (code: string, secret: string, name: string) => join(post(`/api/rooms/${code}/join`, secret, { name }), ctx(code));
const doAct = (code: string, secret: string | null, action: Action | { type: string }) => act(post(`/api/rooms/${code}/action`, secret, { action }), ctx(code));
const viewOf = async (code: string, secret: string | null): Promise<RoomView> =>
  (await (await poll(new Request(`http://t/api/rooms/${code}${secret ? "" : "?board=1"}`, { headers: headers(secret) }), ctx(code))).json()).view;
const ok = async (res: Promise<Response>): Promise<RoomView> => {
  const r = await res;
  const body = await r.json();
  expect(body.error).toBeUndefined();
  expect(r.status).toBe(200);
  return body.view;
};
const refused = async (res: Promise<Response>, status: number, message?: RegExp) => {
  const r = await res;
  expect(r.status).toBe(status);
  if (message) expect((await r.json()).error).toMatch(message);
};

/** A board's table with Ann, Ben and a computer player, everyone ready. */
async function table() {
  const code = await newRoom(BOARD, { board: true });
  await sit(code, ANN, "Ann");
  await sit(code, BEN, "Ben");
  await ok(doAct(code, BOARD, { type: "addBot", level: "easy" }));
  for (const s of [ANN, BEN]) await ok(doAct(code, s, { type: "ready", ready: true }));
  return code;
}

describe("a table run by The Board", () => {
  it("tells the board its public id, and tells a phone only the code", async () => {
    const board = await (await createRoom(post("/api/rooms", BOARD, { board: true }))).json();
    expect(board).toEqual({ code: expect.stringMatching(/^[A-Z]{4}$/), hostId: publicIdFor(BOARD) });
    const phone = await (await createRoom(post("/api/rooms", ANN, { name: "Ann" }))).json();
    expect(Object.keys(phone)).toEqual(["code"]);
  });

  it("starts empty: the board has no seat, and phones join and see that someone else is host", async () => {
    const code = await newRoom(BOARD, { board: true });
    expect((await viewOf(code, null)).players).toEqual([]);
    expect((await sit(code, ANN, "Ann")).status).toBe(200);
    const view = await viewOf(code, ANN);
    expect(view.players).toHaveLength(1);
    expect(view.players[0].isHost).toBe(false);
    expect(view.hostId).toBe(publicIdFor(BOARD));
    expect(view.hostId).not.toBe(view.you);
  });

  it("lets the board add and remove players, start, end and replay, computer players included", async () => {
    const code = await table();
    let view = await ok(doAct(code, BOARD, { type: "start" }));
    expect(view.phase).toBe("Call");
    view = await ok(doAct(code, BOARD, { type: "reset" }));
    expect(view.phase).toBe("Lobby");
    expect(view.players.map((p) => p.ready)).toEqual([false, false, true]);
    await refused(doAct(code, BOARD, { type: "start" }), 400, /ready/);
    for (const s of [ANN, BEN]) await ok(doAct(code, s, { type: "ready", ready: true }));
    expect((await ok(doAct(code, BOARD, { type: "start" }))).phase).toBe("Call");
    await ok(doAct(code, BOARD, { type: "reset" }));
    view = await ok(doAct(code, BOARD, { type: "kick", targetId: publicIdFor(BEN) }));
    expect(view.players.map((p) => p.name)).not.toContain("Ben");
  });

  it("answers the board with the spectator view: no hands, and the tricks it replays", async () => {
    const code = await table();
    const view = await ok(doAct(code, BOARD, { type: "start" }));
    expect(view.myHand).toEqual([]);
    expect(view.you).toBe("");
    expect(view.played).toEqual([]);
    const text = JSON.stringify(view);
    for (const s of [ANN, BEN]) for (const card of (await viewOf(code, s)).myHand) {
      if (!(view.trump?.rank === card.rank && view.trump.suit === card.suit)) expect(text).not.toContain(JSON.stringify(card));
    }
    expect(text).not.toContain(BOARD);
  });

  it("lets the board choose the blind last call, and shows the phones", async () => {
    const code = await table();
    expect((await ok(doAct(code, BOARD, { type: "blindLast", on: true }))).blindLast).toBe(true);
    expect((await viewOf(code, ANN)).blindLast).toBe(true);
  });

  it("needs a phone at the table, because phones run the computer players", async () => {
    const code = await newRoom(BOARD, { board: true });
    for (let i = 0; i < 2; i++) await ok(doAct(code, BOARD, { type: "addBot", level: "normal" }));
    await refused(doAct(code, BOARD, { type: "start" }), 400, /phone/);
  });

  it("keeps the computer players when the last phone leaves", async () => {
    const code = await newRoom(BOARD, { board: true });
    await ok(doAct(code, BOARD, { type: "addBot", level: "hard" }));
    await sit(code, ANN, "Ann");
    await ok(doAct(code, ANN, { type: "leave" }));
    const view = await viewOf(code, null);
    expect(view.players).toHaveLength(1);
    expect(view.players[0].bot).toBe("hard");
    await ok(doAct(code, BOARD, { type: "addBot", level: "hard" })); // still in charge
  });

  it("hands the table to a phone when the board leaves, in any phase, and can't come back", async () => {
    const code = await table();
    await ok(doAct(code, BOARD, { type: "start" }));
    await ok(doAct(code, BOARD, { type: "leave" }));
    const view = await viewOf(code, ANN);
    expect(view.hostId).toBe(view.you);
    expect(view.phase).toBe("Call");
    await refused(doAct(code, BOARD, { type: "reset" }), 403);
    expect((await ok(doAct(code, ANN, { type: "reset" }))).phase).toBe("Lobby");
  });
});

describe("who may run it", () => {
  const RUN: Action[] = [{ type: "addBot", level: "easy" }, { type: "blindLast", on: true }, { type: "kick", targetId: publicIdFor(BEN) }, { type: "start" }, { type: "reset" }];

  it("refuses strangers, missing credentials, the board's public id and seated guests", async () => {
    const code = await table();
    for (const action of [...RUN, { type: "leave" } as Action]) {
      await refused(doAct(code, "stranger-secret-00001", action), 403);
      await refused(doAct(code, null, action), 403);
      await refused(doAct(code, publicIdFor(BOARD), action), 403);
    }
    for (const action of RUN) await refused(doAct(code, ANN, action), 400, /host/);
    expect((await viewOf(code, null)).players).toHaveLength(3);
  });

  it("refuses the board anything a player does", async () => {
    const code = await table();
    await ok(doAct(code, BOARD, { type: "start" }));
    const others = [{ type: "call", value: 0 }, { type: "play", card: { rank: 2, suit: "c" } }, { type: "ready", ready: true }, { type: "rename", name: "x" }, { type: "advance" }, { type: "botTurn" }, { type: "nudge" }, { type: "back" }, { type: "emote", emote: "gg" }, { type: "look", look: {} }];
    for (const action of others) await refused(doAct(code, BOARD, action), 403);
  });

  it("gives a board no power over another board's table, or one a phone created", async () => {
    const theirs = await newRoom("board-secret-00000002", { board: true });
    const phones = await newRoom(ANN, { name: "Ann" });
    for (const code of [theirs, phones]) for (const action of RUN) await refused(doAct(code, BOARD, action), 403);
  });

  it("only the exact marker creates a board's table", async () => {
    for (const board of [undefined, false, 1, "true", {}]) {
      const view = await viewOf(await newRoom(ANN, { name: "Ann", board }), ANN);
      expect(view.players).toHaveLength(1);
      expect(view.players[0].isHost).toBe(true);
    }
  });
});

describe("tables created by phones", () => {
  it("are stored without the marker, and a host who has left gets no board powers", async () => {
    const code = await newRoom(ANN, { name: "Ann" });
    const stored = await mutateRoom(code, (room) => structuredClone(room));
    expect(stored!.result).not.toHaveProperty("boardHost");
    await ok(doAct(code, ANN, { type: "leave" }));
    await refused(doAct(code, ANN, { type: "addBot", level: "easy" }), 403);
  });

  it("still empty when the last human leaves, and un-ready everyone on a reset", async () => {
    const code = await newRoom(ANN, { name: "Ann" });
    await ok(doAct(code, ANN, { type: "addBot", level: "easy" }));
    await ok(doAct(code, ANN, { type: "start" }));
    expect((await ok(doAct(code, ANN, { type: "reset" }))).players.map((p) => p.ready)).toEqual([false, false]);
    expect((await ok(doAct(code, ANN, { type: "leave" }))).players).toEqual([]);
  });
});
