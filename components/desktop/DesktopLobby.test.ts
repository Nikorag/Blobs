import { describe, expect, it } from "vitest";
import type { PublicPlayer } from "@/lib/game/types";
import { waitingFor } from "./DesktopLobby";

const seat = (name: string, over: Partial<PublicPlayer> = {}) => ({ id: name, name, ready: false, isHost: false, ...over }) as PublicPlayer;
const cpu = seat("Cpu", { bot: "easy", ready: true });

describe("what a table is waiting for", () => {
  it.each([
    ["nobody", [], /join from a phone/],
    ["only computers", [cpu, cpu], /join from a phone/],
    ["one person", [seat("Ann", { ready: true })], /one more player/],
    ["one who isn't ready", [seat("Ann"), cpu], /Ann to tap ready/],
    ["several who aren't ready", [seat("Ann"), seat("Ben"), cpu], /2 players/],
  ])("%s", (_n, players, want) => expect(waitingFor(players)).toMatch(want));
  it("nothing, once everyone is ready. A phone host never has to be", () => {
    expect(waitingFor([seat("Ann", { ready: true }), cpu])).toBeNull();
    expect(waitingFor([seat("Ann", { isHost: true }), seat("Ben", { ready: true })])).toBeNull();
  });
});
