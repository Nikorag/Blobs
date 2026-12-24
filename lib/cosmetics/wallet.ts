import type { Look } from "@/lib/game/look";
import { cleanLook, defaultLook } from "@/lib/game/look";
import type { RoomView } from "@/lib/game/types";
import { scoreFor } from "@/lib/game/engine";
import { SOLO_CODE } from "@/lib/solo/code";
import { addToQuests, addToStats, type Daily, dailyGift, dailyReady, emptyDaily, emptyQuests, emptyStats, gameFacts, LEVEL_UP_COINS, levelOf, parseDaily, parseQuests, parseStats, type Quests, questsFor, type Stats, xpFor } from "@/lib/progress/progress";
import { CARD_STYLES, type CardStyle, type Slot, TABLES, type TableTheme, itemKey, price } from "./catalog";

/** Everything remembered about a player: in their Zonto cloud save, or on the device if they play as a guest. */
export interface Wallet {
  v: 1;
  coins: number;
  /** itemKey()s of paid items bought. */
  owned: string[];
  cards: CardStyle;
  table: TableTheme;
  /** The blob they last designed, re-applied when they join a lobby. */
  look: Look | null;
  /** Fingerprints of games already paid out, newest last. */
  awards: string[];
  xp: number;
  stats: Stats;
  daily: Daily;
  quests: Quests;
}

export const emptyWallet = (): Wallet => ({ v: 1, coins: 0, owned: [], cards: "classic", table: "meadow", look: null, awards: [], xp: 0, stats: emptyStats(), daily: emptyDaily(), quests: emptyQuests() });

const MAX_AWARDS = 40;

/** Read a cloud save defensively; anything unrecognised falls back to empty. */
export function parseWallet(data: unknown): Wallet {
  const raw = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const strings = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);
  const fresh = emptyWallet();
  return {
    v: 1,
    coins: Number.isFinite(raw.coins) ? Math.max(0, Math.floor(raw.coins as number)) : 0,
    owned: strings(raw.owned),
    cards: CARD_STYLES.includes(raw.cards as CardStyle) ? (raw.cards as CardStyle) : fresh.cards,
    table: TABLES.includes(raw.table as TableTheme) ? (raw.table as TableTheme) : fresh.table,
    look: raw.look ? cleanLook(raw.look, defaultLook(0)) : null,
    awards: strings(raw.awards).slice(-MAX_AWARDS),
    xp: Number.isFinite(raw.xp) ? Math.max(0, Math.floor(raw.xp as number)) : 0,
    stats: parseStats(raw.stats),
    daily: parseDaily(raw.daily),
    quests: parseQuests(raw.quests),
  };
}

/** Buy an item. Null if it's free, already owned or too expensive. */
export function buy(wallet: Wallet, slot: Slot, id: string): Wallet | null {
  const cost = price(slot, id);
  const key = itemKey(slot, id);
  if (cost === 0 || wallet.owned.includes(key) || wallet.coins < cost) return null;
  return { ...wallet, coins: wallet.coins - cost, owned: [...wallet.owned, key] };
}

/** Pay out `coins` once per `fingerprint`. */
export function award(wallet: Wallet, fingerprint: string, coins: number): Wallet {
  if (coins <= 0 || wallet.awards.includes(fingerprint)) return wallet;
  return { ...wallet, coins: wallet.coins + coins, awards: [...wallet.awards, fingerprint].slice(-MAX_AWARDS) };
}

const FINISH = 15;
const WIN = 10;
const SPOT_ON = 2;

/** Coins a finished game is worth to the viewing player. Any game with computer players pays half. */
export function gameReward(view: RoomView): number {
  if (view.phase !== "End") return 0;
  const best = Math.max(...view.players.map((p) => p.total));
  const mine = view.players.find((p) => p.id === view.you);
  if (!mine) return 0;
  const spotOn = view.history.filter((r) => r.calls[view.you] === r.tricks[view.you]).length;
  const total = FINISH + (mine.total === best ? WIN : 0) + SPOT_ON * spotOn;
  return view.code === SOLO_CODE || view.players.some((p) => p.bot) ? Math.ceil(total / 2) : total;
}

/** A stable id for one finished game (the deals are random, so the scoreline is unique in practice). */
export function gameFingerprint(view: RoomView): string {
  const rounds = view.history.map((r) => view.players.map((p) => `${scoreFor(r, p.id)}`).join(",")).join(";");
  let h = 5381;
  for (let i = 0; i < rounds.length; i++) h = ((h * 33) ^ rounds.charCodeAt(i)) >>> 0;
  return `${view.code}:${view.history.length}:${h.toString(36)}`;
}

/** Settle a finished game: coins, experience, statistics and quests, exactly once per game. */
export function settleGame(wallet: Wallet, view: RoomView, day: string): Wallet {
  const coins = gameReward(view);
  const paid = award(wallet, gameFingerprint(view), coins);
  if (paid === wallet) return wallet;
  const facts = gameFacts(view);
  const xp = wallet.xp + xpFor(facts);
  const levelsGained = levelOf(xp).level - levelOf(wallet.xp).level;
  return {
    ...paid,
    coins: paid.coins + levelsGained * LEVEL_UP_COINS,
    xp,
    stats: addToStats(wallet.stats, facts),
    quests: addToQuests(wallet.quests, facts, day),
  };
}

/** Take today's gift. Unchanged if it has been taken already. */
export function claimDaily(wallet: Wallet, day: string): Wallet {
  if (!dailyReady(wallet.daily, day)) return wallet;
  return { ...wallet, coins: wallet.coins + dailyGift(wallet.daily), daily: { last: day, count: wallet.daily.count + 1 } };
}

/** Collect a finished quest. Unchanged if it isn't finished, isn't one of today's, or was already collected. */
export function claimQuest(wallet: Wallet, id: string, day: string): Wallet {
  const quest = questsFor(wallet.quests, day).find((q) => q.id === id);
  if (!quest || quest.claimed || quest.progress < quest.goal) return wallet;
  const today = wallet.quests.day === day ? wallet.quests : { ...emptyQuests(), day };
  return { ...wallet, coins: wallet.coins + quest.coins, quests: { ...today, claimed: [...today.claimed, id] } };
}

/** Has this guest done anything worth carrying over to an account? */
export function hasProgress(w: Wallet): boolean {
  return w.coins > 0 || w.xp > 0 || w.owned.length > 0 || w.look !== null || w.daily.count > 0;
}

/** Fold what a guest earned on this device into the account they've just signed in to. The account's own choices win. */
export function mergeWallets(account: Wallet, guest: Wallet): Wallet {
  const sum = (key: keyof Stats) => account.stats[key] + guest.stats[key];
  const newer = guest.daily.last > account.daily.last ? guest.daily : account.daily;
  return {
    ...account,
    coins: account.coins + guest.coins,
    owned: [...new Set([...account.owned, ...guest.owned])],
    cards: account.cards === "classic" ? guest.cards : account.cards,
    table: account.table === "meadow" ? guest.table : account.table,
    look: account.look ?? guest.look,
    awards: [...new Set([...account.awards, ...guest.awards])].slice(-MAX_AWARDS),
    xp: account.xp + guest.xp,
    stats: {
      games: sum("games"),
      wins: sum("wins"),
      rounds: sum("rounds"),
      spotOn: sum("spotOn"),
      bestScore: Math.max(...[account.stats, guest.stats].filter((s) => s.games > 0).map((s) => s.bestScore), account.stats.games || guest.stats.games ? -Infinity : 0),
      bestStreak: Math.max(account.stats.bestStreak, guest.stats.bestStreak),
    },
    // One gift a day, however many places you play.
    daily: { last: newer.last, count: Math.max(account.daily.count, guest.daily.count) },
    quests: account.quests.day >= guest.quests.day ? account.quests : guest.quests,
  };
}
