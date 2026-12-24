import type { RoomView } from "@/lib/game/types";

/** Levels, statistics, the daily gift and daily quests. Pure functions; the wallet stores the results. */

export interface Stats {
  games: number;
  wins: number;
  rounds: number;
  /** Rounds where the call was hit exactly. */
  spotOn: number;
  bestScore: number;
  /** Longest run of exact calls inside one game. */
  bestStreak: number;
}

export interface Daily {
  /** The local day (YYYY-MM-DD) the last gift was taken, or "". */
  last: string;
  /** Gifts taken so far. Missing a day never resets it. */
  count: number;
}

export interface Quests {
  day: string;
  progress: Record<string, number>;
  claimed: string[];
}

export const emptyStats = (): Stats => ({ games: 0, wins: 0, rounds: 0, spotOn: 0, bestScore: 0, bestStreak: 0 });
export const emptyDaily = (): Daily => ({ last: "", count: 0 });
export const emptyQuests = (): Quests => ({ day: "", progress: {}, claimed: [] });

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const record = (x: unknown) => (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
const count = (x: unknown) => (Number.isFinite(x) ? Math.max(0, Math.floor(x as number)) : 0);
const day = (x: unknown) => (typeof x === "string" && DAY.test(x) ? x : "");

export function parseStats(data: unknown): Stats {
  const raw = record(data);
  const out = emptyStats();
  for (const key of Object.keys(out) as (keyof Stats)[]) out[key] = count(raw[key]);
  // The only one that can be below zero.
  if (Number.isInteger(raw.bestScore)) out.bestScore = raw.bestScore as number;
  return out;
}

export function parseDaily(data: unknown): Daily {
  const raw = record(data);
  return { last: day(raw.last), count: count(raw.count) };
}

export function parseQuests(data: unknown): Quests {
  const raw = record(data);
  const progress: Record<string, number> = {};
  for (const q of QUESTS) if (record(raw.progress)[q.id] !== undefined) progress[q.id] = count(record(raw.progress)[q.id]);
  const claimed = Array.isArray(raw.claimed) ? raw.claimed.filter((id): id is string => QUESTS.some((q) => q.id === id)) : [];
  return { day: day(raw.day), progress, claimed };
}

/** The player's own calendar day, so gifts and quests turn over at their midnight. */
export function localDay(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// --- What happened in a game -------------------------------------------------

export interface GameFacts {
  won: boolean;
  score: number;
  rounds: number;
  spotOn: number;
  /** Exact calls of zero, and of three or more. */
  zeros: number;
  bigCalls: number;
  streak: number;
}

export function gameFacts(view: RoomView): GameFacts {
  const mine = view.players.find((p) => p.id === view.you);
  const best = Math.max(...view.players.map((p) => p.total));
  const facts: GameFacts = { won: mine?.total === best, score: mine?.total ?? 0, rounds: view.history.length, spotOn: 0, zeros: 0, bigCalls: 0, streak: 0 };
  let run = 0;
  for (const r of view.history) {
    const call = r.calls[view.you];
    if (call === undefined || call !== r.tricks[view.you]) {
      run = 0;
      continue;
    }
    run += 1;
    facts.spotOn += 1;
    facts.streak = Math.max(facts.streak, run);
    if (call === 0) facts.zeros += 1;
    if (call >= 3) facts.bigCalls += 1;
  }
  return facts;
}

export function addToStats(stats: Stats, facts: GameFacts): Stats {
  return {
    games: stats.games + 1,
    wins: stats.wins + (facts.won ? 1 : 0),
    rounds: stats.rounds + facts.rounds,
    spotOn: stats.spotOn + facts.spotOn,
    // A first game can end below zero, and that is still the best so far.
    bestScore: stats.games ? Math.max(stats.bestScore, facts.score) : facts.score,
    bestStreak: Math.max(stats.bestStreak, facts.streak),
  };
}

// --- Levels ------------------------------------------------------------------

export const LEVEL_UP_COINS = 25;

export const xpFor = (facts: GameFacts): number => 40 + facts.spotOn * 10 + (facts.won ? 30 : 0);

/** Each level costs 50 more than the last, starting at 100. */
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let need = 100;
  let into = xp;
  while (into >= need) {
    into -= need;
    level += 1;
    need += 50;
  }
  return { level, into, need };
}

// --- Daily gift --------------------------------------------------------------

export const GIFTS = [10, 15, 20, 25, 30, 40, 75] as const;

/** `>` rather than `!==`: winding the clock back can't earn a second gift. */
export const dailyReady = (daily: Daily, today: string): boolean => today > daily.last;
export const dailyGift = (daily: Daily): number => GIFTS[daily.count % GIFTS.length];

// --- Daily quests ------------------------------------------------------------

interface QuestDef {
  id: string;
  title: string;
  goal: number;
  coins: number;
  /** How a finished game moves it on. `best` quests keep the highest single-game value instead of adding up. */
  count: (facts: GameFacts) => number;
  best?: boolean;
}

export const QUESTS: readonly QuestDef[] = [
  { id: "hit", title: "Hit your call 6 times", goal: 6, coins: 30, count: (f) => f.spotOn },
  { id: "play", title: "Finish 2 games", goal: 2, coins: 30, count: () => 1 },
  { id: "win", title: "Win a game", goal: 1, coins: 40, count: (f) => (f.won ? 1 : 0) },
  { id: "zero", title: "Call zero and take none, twice", goal: 2, coins: 30, count: (f) => f.zeros },
  { id: "big", title: "Hit a call of 3 or more", goal: 1, coins: 40, count: (f) => f.bigCalls },
  { id: "streak", title: "Hit 3 calls in a row", goal: 3, coins: 40, count: (f) => f.streak, best: true },
];

const PER_DAY = 3;

/** Today's quests: the same for everyone, rotating with the date. */
export function questIds(today: string): string[] {
  const n = Math.floor(Date.parse(`${today}T00:00:00Z`) / 86_400_000) || 0;
  return Array.from({ length: PER_DAY }, (_, i) => QUESTS[(n + i * 2) % QUESTS.length].id);
}

export interface QuestState {
  id: string;
  title: string;
  goal: number;
  coins: number;
  progress: number;
  claimed: boolean;
}

export function questsFor(quests: Quests, today: string): QuestState[] {
  const current = quests.day === today ? quests : emptyQuests();
  return questIds(today).map((id) => {
    const { title, goal, coins } = QUESTS.find((q) => q.id === id)!;
    return { id, title, goal, coins, progress: Math.min(goal, current.progress[id] ?? 0), claimed: current.claimed.includes(id) };
  });
}

export function addToQuests(quests: Quests, facts: GameFacts, today: string): Quests {
  const current = quests.day === today ? quests : { ...emptyQuests(), day: today };
  const progress = { ...current.progress };
  for (const id of questIds(today)) {
    const def = QUESTS.find((q) => q.id === id)!;
    const now = progress[id] ?? 0;
    progress[id] = def.best ? Math.max(now, def.count(facts)) : now + def.count(facts);
  }
  return { ...current, progress };
}
