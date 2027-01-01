import { createDeck, sameCard, shuffle, trickWinnerIndex } from "@/lib/game/cards";
import type { BotInput } from "./types";

const SAMPLES = 400;

/**
 * Call the one-card round without seeing the card. Nobody has a choice of card to play, so the chance
 * of winning depends only on the trump and where you sit: deal it out many times and count.
 */
export function blindCall({ view, difficulty }: BotInput, rng: () => number): number {
  if (view.forbiddenCall === 0) return 1;
  if (view.forbiddenCall === 1) return 0;
  const trump = view.trump!;
  const deck = createDeck().filter((c) => !sameCard(c, trump));
  const n = view.players.length;
  const seat = (id: string | null) => view.players.findIndex((p) => p.id === id);
  // The player after the dealer leads.
  const place = (seat(view.you) - seat(view.dealerId) - 1 + n) % n;
  let wins = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const trick = shuffle(deck, rng).slice(0, n).map((card, j) => ({ card, playerId: String(j) }));
    if (trickWinnerIndex(trick, trump) === place) wins++;
  }
  const chance = wins / SAMPLES;
  // Easy goes on a feeling. The others weigh it up: calling 1 scores +1 or -1, calling 0 scores 0 or -1.
  if (difficulty === "easy") return rng() < chance ? 1 : 0;
  return 2 * chance - 1 > -chance ? 1 : 0;
}
