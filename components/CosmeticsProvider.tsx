"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { type CardStyle, type Slot, type TableTheme, isOwned as ownedIn } from "@/lib/cosmetics/catalog";
import { buy as buyIn, claimDaily, claimQuest, emptyWallet, gameFingerprint, hasProgress, mergeWallets, parseWallet, settleGame, type Wallet } from "@/lib/cosmetics/wallet";
import type { Look } from "@/lib/game/look";
import type { RoomView } from "@/lib/game/types";
import { type Daily, localDay, type Quests, type Stats } from "@/lib/progress/progress";
import { useZonto } from "./ZontoProvider";

interface CosmeticsState {
  /** `ready` once the wallet has loaded, from the account or from this device. */
  status: "loading" | "ready";
  /** Where the wallet lives. A guest's is on this device only. */
  guest: boolean;
  coins: number;
  xp: number;
  stats: Stats;
  daily: Daily;
  quests: Quests;
  cards: CardStyle;
  table: TableTheme;
  /** The blob the player last designed, if any. */
  savedLook: Look | null;
  isOwned: (slot: Slot, id: string) => boolean;
  buy: (slot: Slot, id: string) => boolean;
  equipCards: (style: CardStyle) => void;
  equipTable: (table: TableTheme) => void;
  rememberLook: (look: Look) => void;
  claimDaily: () => void;
  claimQuest: (id: string) => void;
  /** Pay out a finished game once. */
  settle: (view: RoomView) => void;
  isSettled: (view: RoomView) => boolean;
}

const SAVE_DELAY_MS = 500;
const GUEST_KEY = "blobs:wallet";
const EMPTY = emptyWallet();

function readGuest(): Wallet {
  try {
    return parseWallet(JSON.parse(localStorage.getItem(GUEST_KEY) ?? "null"));
  } catch {
    return emptyWallet();
  }
}

function writeGuest(wallet: Wallet | null): void {
  try {
    if (wallet) localStorage.setItem(GUEST_KEY, JSON.stringify(wallet));
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    // storage unavailable: it lasts for this visit
  }
}

/** `owner` is an account id, or null for a guest. `guest` is also true when an account's save can't be reached. */
interface Loaded {
  owner: number | null;
  guest: boolean;
  wallet: Wallet;
}

// Kept outside React so several changes in one tap (buy, then wear) each build on the last.
let loadedNow: Loaded | null = null;
const listeners = new Set<() => void>();
const getLoaded = () => loadedNow;
const getNothing = () => null;
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
function put(next: Loaded): void {
  loadedNow = next;
  listeners.forEach((l) => l());
}

/** The queued cloud save, and whether the guest wallet has been folded in without being saved yet. */
const cloud: { timer?: ReturnType<typeof setTimeout>; unsavedMerge: boolean } = { unsavedMerge: false };

function queueSave(client: ReturnType<typeof useZonto>["client"]): void {
  clearTimeout(cloud.timer);
  cloud.timer = setTimeout(() => {
    const now = loadedNow;
    if (!now || now.guest) return;
    client
      .saveGame(now.wallet)
      .then(() => {
        if (!cloud.unsavedMerge) return;
        // Only forget the device's copy once the account definitely has it.
        cloud.unsavedMerge = false;
        writeGuest(null);
      })
      .catch(() => {});
  }, SAVE_DELAY_MS);
}

/** A save queued for one player must never land in the next one's slot. */
function dropQueuedSave(): void {
  clearTimeout(cloud.timer);
  cloud.unsavedMerge = false;
}

const CosmeticsContext = createContext<CosmeticsState | null>(null);

export function useCosmetics(): CosmeticsState {
  const ctx = useContext(CosmeticsContext);
  if (!ctx) throw new Error("useCosmetics must be used inside <CosmeticsProvider>");
  return ctx;
}

/**
 * Coins, levels and unlocked cosmetics. Signed-in players' live in their Zonto cloud save. Everyone
 * else's live on the device, and move into the account the first time they sign in.
 */
export function CosmeticsProvider({ children }: { children: React.ReactNode }) {
  const { client, status: zontoStatus, player } = useZonto();
  const loaded = useSyncExternalStore(subscribe, getLoaded, getNothing);
  const userId = zontoStatus === "signedIn" ? (player?.id ?? null) : null;
  const current = zontoStatus !== "loading" && loaded?.owner === userId ? loaded : null;
  const wallet = current?.wallet ?? EMPTY;
  const ready = current !== null;

  useEffect(() => {
    dropQueuedSave();
    if (zontoStatus === "loading") return;
    let cancelled = false;
    const load =
      userId === null
        ? Promise.resolve({ wallet: readGuest(), guest: true })
        : client
            .loadSave<unknown>()
            .then(({ data }) => ({ wallet: parseWallet(data), guest: false }))
            // Cloud saves disabled or the platform is down: never block the game, play on as a guest.
            .catch(() => ({ wallet: readGuest(), guest: true }));
    load.then((result) => {
      if (cancelled) return;
      const local = result.guest ? null : readGuest();
      if (local && hasProgress(local)) {
        cloud.unsavedMerge = true;
        put({ owner: userId, guest: false, wallet: mergeWallets(result.wallet, local) });
        queueSave(client);
      } else {
        put({ owner: userId, ...result });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [client, zontoStatus, userId]);

  /** Apply a change to the wallet and save it wherever it lives. Returns whether anything changed. */
  const change = useCallback(
    (fn: (wallet: Wallet) => Wallet | null): boolean => {
      const now = getLoaded();
      if (!ready || !now) return false;
      const next = fn(now.wallet);
      if (!next || next === now.wallet) return false;
      put({ ...now, wallet: next });
      if (now.guest) writeGuest(next);
      else queueSave(client);
      return true;
    },
    [ready, client],
  );

  const owned = useMemo(() => new Set(wallet.owned), [wallet.owned]);

  const value = useMemo<CosmeticsState>(
    () => ({
      status: ready ? "ready" : "loading",
      guest: current?.guest ?? true,
      coins: wallet.coins,
      xp: wallet.xp,
      stats: wallet.stats,
      daily: wallet.daily,
      quests: wallet.quests,
      cards: wallet.cards,
      table: wallet.table,
      savedLook: wallet.look,
      isOwned: (slot, id) => ownedIn(owned, slot, id),
      buy: (slot, id) => change((w) => buyIn(w, slot, id)),
      equipCards: (cards) => void change((w) => (ownedIn(new Set(w.owned), "cards", cards) ? { ...w, cards } : null)),
      equipTable: (table) => void change((w) => (ownedIn(new Set(w.owned), "table", table) ? { ...w, table } : null)),
      rememberLook: (look) => void change((w) => ({ ...w, look })),
      claimDaily: () => void change((w) => claimDaily(w, localDay())),
      claimQuest: (id) => void change((w) => claimQuest(w, id, localDay())),
      settle: (view) => void change((w) => settleGame(w, view, localDay())),
      isSettled: (view) => wallet.awards.includes(gameFingerprint(view)),
    }),
    [ready, current?.guest, wallet, owned, change],
  );

  return <CosmeticsContext.Provider value={value}>{children}</CosmeticsContext.Provider>;
}
