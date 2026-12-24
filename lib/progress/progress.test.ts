import { describe, expect, it } from "vitest";
import { claimDaily, claimQuest, emptyWallet, hasProgress, mergeWallets, parseWallet, settleGame } from "@/lib/cosmetics/wallet";
import { defaultLook } from "@/lib/game/look";
import type { RoomView } from "@/lib/game/types";
import { dailyReady, GIFTS, LEVEL_UP_COINS, levelOf, localDay, questIds, QUESTS, questsFor , parseStats } from "./progress";

const TODAY = "2026-12-24";

/** A finished game: each entry is [cards, my call, my tricks]. */
function finished(rounds: [number, number, number][], mine: number, theirs: number): RoomView {
  const player = (id: string, total: number) => ({ id, name: id, look: defaultLook(0), total });
  return {
    code: "ABCD",
    phase: "End",
    you: "me",
    players: [player("me", mine), player("them", theirs)],
    history: rounds.map(([cards, call, won]) => ({ cards, calls: { me: call, them: 0 }, tricks: { me: won, them: cards - won } })),
  } as unknown as RoomView;
}

const WIN = finished([[4, 3, 3], [3, 0, 0], [2, 1, 1], [1, 1, 0]], 3, 1);

describe("settling a game", () => {
  it("records coins, xp and stats once", () => {
    const after = settleGame(emptyWallet(), WIN, TODAY);
    expect(after.coins).toBe(15 + 10 + 3 * 2 + LEVEL_UP_COINS); // 100 xp is exactly level 2
    expect(after.xp).toBe(40 + 30 + 30);
    expect(after.stats).toEqual({ games: 1, wins: 1, rounds: 4, spotOn: 3, bestScore: 3, bestStreak: 3 });
    expect(settleGame(after, WIN, TODAY)).toBe(after);
  });

  it("ignores a game still in progress", () => {
    const w = emptyWallet();
    expect(settleGame(w, { ...WIN, phase: "Play" }, TODAY)).toBe(w);
  });
});

describe("levels", () => {
  it("cost more each time", () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelOf(99).level).toBe(1);
    expect(levelOf(100)).toEqual({ level: 2, into: 0, need: 150 });
    expect(levelOf(250).level).toBe(3);
  });
});

describe("daily gift", () => {
  it("can be taken once a day, cycles, and forgives missed days", () => {
    let w = claimDaily(emptyWallet(), "2026-12-01");
    expect(w.coins).toBe(GIFTS[0]);
    expect(claimDaily(w, "2026-12-01")).toBe(w);
    w = claimDaily(w, "2026-12-20");
    expect(w.coins).toBe(GIFTS[0] + GIFTS[1]);
    expect(dailyReady(w.daily, "2026-12-19")).toBe(false); // clock wound back
  });

  it("uses the local calendar day", () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("quests", () => {
  it("offers three different ones every day", () => {
    for (let d = 1; d <= 28; d++) expect(new Set(questIds(`2026-02-${String(d).padStart(2, "0")}`)).size).toBe(3);
  });

  it("progress, pay out once, and reset the next day", () => {
    let w = emptyWallet();
    for (let i = 0; i < 6; i++) w = settleGame(w, finished([[4, 3, 3], [3, 0, 0], [2, 1, 1], [1, 1, i % 2]], 3 + i, 1), TODAY);
    const quest = questsFor(w.quests, TODAY).find((q) => q.progress >= q.goal)!;
    const paid = claimQuest(w, quest.id, TODAY);
    expect(paid.coins).toBe(w.coins + quest.coins);
    expect(claimQuest(paid, quest.id, TODAY)).toBe(paid);
    expect(claimQuest(paid, quest.id, "2026-12-25")).toBe(paid);
    expect(questsFor(paid.quests, "2026-12-25").every((q) => q.progress === 0 && !q.claimed)).toBe(true);
  });

  it("won't pay an unfinished quest or one that isn't on offer", () => {
    const w = emptyWallet();
    const missing = QUESTS.find((q) => !questIds(TODAY).includes(q.id))!;
    expect(claimQuest(w, questIds(TODAY)[0], TODAY)).toBe(w);
    expect(claimQuest(w, missing.id, TODAY)).toBe(w);
  });
});

describe("guest wallets", () => {
  it("fold into an account without losing or duplicating anything", () => {
    const guest = { ...settleGame(emptyWallet(), WIN, TODAY), owned: ["hat:cap"], table: "candy" as const };
    const account = { ...emptyWallet(), coins: 100, owned: ["hat:cap", "hat:crown"], cards: "gold" as const, xp: 50 };
    const merged = mergeWallets(account, guest);
    expect(merged.coins).toBe(100 + guest.coins);
    expect(merged.owned).toEqual(["hat:cap", "hat:crown"]);
    expect(merged.cards).toBe("gold");
    expect(merged.table).toBe("candy");
    expect(merged.xp).toBe(150);
    expect(settleGame(merged, WIN, TODAY)).toBe(merged); // the guest's game isn't paid again
  });

  it("know when there is nothing to carry over", () => {
    expect(hasProgress(emptyWallet())).toBe(false);
    expect(hasProgress(claimDaily(emptyWallet(), TODAY))).toBe(true);
  });

  it("survive a round trip through storage, and junk", () => {
    const w = settleGame(emptyWallet(), WIN, TODAY);
    expect(parseWallet(JSON.parse(JSON.stringify(w)))).toEqual(w);
    expect(parseWallet({ xp: "lots", stats: 3, daily: { last: "tomorrow" }, quests: { claimed: ["nope"] }, table: "moon" })).toEqual(emptyWallet());
  });
});

it("keeps a best score below zero", () => {
  expect(parseStats({ games: 1, bestScore: -2 }).bestScore).toBe(-2);
  expect(parseStats({ bestScore: "lots" }).bestScore).toBe(0);
});
