"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { play as playSound } from "@/lib/client/audio";
import { centreOf, sparkle } from "@/lib/client/fx";
import { vibrate } from "@/lib/client/identity";
import type { RoomHandle } from "@/lib/client/roomHandle";
import { prefersReducedMotion, useSettings } from "@/lib/client/settings";
import { useMusic } from "@/lib/client/useMusic";
import { sameCard, SUIT_INFO, trickWinnerIndex } from "@/lib/game/cards";
import { isBlindCall } from "@/lib/game/engine";
import type { Card, PlayedCard, RoomView } from "@/lib/game/types";
import { FAST_FACTOR } from "@/lib/solo/useSoloGame";
import { Avatar, type Mood } from "./Avatar";
import { CoachTip, dismissTip, type Tip } from "./Coach";
import { ConfirmSheet } from "./ConfirmSheet";
import { useCosmetics } from "./CosmeticsProvider";
import { EmoteBubble, EmotePicker } from "./Emote";
import { Hand } from "./Hand";
import { Icon } from "./Icon";
import { cardStyleOf, cardTilt, PlayingCard } from "./PlayingCard";
import { RecapSheet } from "./RecapSheet";
import { ScoresSheet } from "./ScoresSheet";
import { DealerBadge, Seat, Tally } from "./Seat";
import { SettingsSheet } from "./SettingsSheet";
import { Sheet } from "./Sheet";
import { SuitMark } from "./Suit";
import { TableRoom } from "./TableRoom";
import { TurnTimer, useTurnCountdown } from "./TurnTimer";

/** How long the trump card holds in the middle of the table, and how long it takes to fly to the header. */
const TRUMP_SHOW_MS = 1700;
const TRUMP_FLY_MS = 500;
/** How long a finished trick is held up with its winner, and how long the winner takes to swallow it. */
const TRICK_SHOW_MS = 1400;
const TRICK_SWEEP_MS = 550;
const REFUSED_MS = 1800;

/**
 * Where a player's card lies, as a direction from the middle of the table: yours nearest you, the
 * others in an arc across the far side in the order they sit.
 */
function spot(seat: number, opponents: number): { x: number; y: number } {
  if (seat < 0) return { x: 0, y: 1 };
  const t = opponents === 1 ? 0.5 : seat / (opponents - 1);
  const a = ((198 + t * 144) * Math.PI) / 180;
  return { x: Math.cos(a), y: Math.sin(a) };
}

export function GameScreen({ room, view }: { room: RoomHandle; view: RoomView }) {
  const cosmetics = useCosmetics();
  const settings = useSettings();
  useMusic("table");
  const [scoresOpen, setScoresOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [tapped, setTapped] = useState<Card | null>(null);
  const [refused, setRefused] = useState<Card | null>(null);
  const refusedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetRefs = useRef(new Map<string, HTMLElement>());
  const cardRefs = useRef(new Map<string, HTMLElement>());

  const count = view.players.length;
  const meIdx = view.players.findIndex((p) => p.id === view.you);
  const me = view.players[meIdx];
  const myTurn = view.turnId === view.you;
  const blind = isBlindCall(view);
  const countdown = useTurnCountdown(view.turnDeadline, room.serverNow);
  const nameOf = (id: string | null) => view.players.find((p) => p.id === id)?.name ?? "Someone";
  const pace = room.solo && settings.fastPlay ? FAST_FACTOR : 1;

  // Opponents in seating order, starting with whoever sits after me.
  const opponents = useMemo(() => Array.from({ length: count - 1 }, (_, i) => view.players[(meIdx + 1 + i) % count]), [view.players, meIdx, count]);
  const seatOf = (id: string) => opponents.findIndex((p) => p.id === id);

  // --- The finished trick: hold it up with its winner, then the winner gobbles it. ---
  const trickKey = view.lastTrick ? `${view.roundNumber}:${view.lastTrick.cards.map((c) => `${c.card.rank}${c.card.suit}`).join(",")}` : null;
  // The last trick that has been fully shown. One already on the table when you arrive isn't replayed.
  const [resolved, setResolved] = useState(trickKey);
  const [sweep, setSweep] = useState<{ key: string; to: Record<string, { dx: number; dy: number }> } | null>(null);
  const resolving = trickKey !== null && resolved !== trickKey;
  const sweeping = resolving && sweep?.key === trickKey;

  useEffect(() => {
    if (!resolving || !trickKey) return;
    const { winnerId, cards } = view.lastTrick!;
    const iWon = winnerId === view.you;
    const t1 = setTimeout(() => {
      const target = targetRefs.current.get(winnerId);
      const at = centreOf(target);
      const to: Record<string, { dx: number; dy: number }> = {};
      for (const pc of cards) {
        const from = centreOf(cardRefs.current.get(pc.playerId));
        to[pc.playerId] = { dx: at.x - from.x, dy: at.y - from.y };
      }
      setSweep({ key: trickKey, to });
      vibrate(iWon ? [30, 40, 30] : 12);
      playSound(iWon ? "trickWin" : "trickLost", { delay: 0.25 });
    }, TRICK_SHOW_MS * pace);
    const t2 = setTimeout(() => {
      if (iWon) {
        const at = centreOf(targetRefs.current.get(winnerId));
        sparkle(at.x, at.y);
      }
      setResolved(trickKey);
    }, TRICK_SHOW_MS * pace + TRICK_SWEEP_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // Only a new trick restarts the sequence; later view updates must not cancel it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trickKey]);

  const showingLast = view.trick.length === 0 && resolving;
  const tableCards: PlayedCard[] = showingLast ? view.lastTrick!.cards : view.trick;
  const winnerId = showingLast ? view.lastTrick!.winnerId : null;
  // Whose card is winning so far, so nobody has to work it out.
  const leadingId = !showingLast && view.trump && view.trick.length > 1 ? view.trick[trickWinnerIndex(view.trick, view.trump)].playerId : null;
  const gulpId = sweeping ? winnerId : null;

  const moodOf = (p: { id: string; call: number | null; tricks: number }): Mood | undefined => {
    if (p.call === null || view.phase === "Call") return undefined;
    if (p.tricks > p.call) return "sad";
    return winnerId === p.id ? "happy" : undefined;
  };

  // --- Turn cues ---
  const wasMyTurn = useRef(false);
  const cueTurn = myTurn && !resolving;
  useEffect(() => {
    if (cueTurn && !wasMyTurn.current) {
      vibrate(view.players.some((p) => !p.bot && p.id !== view.you) ? [180, 60, 180] : 30);
      playSound("yourTurn");
    }
    wasMyTurn.current = cueTurn;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cueTurn]);

  // A snap for every card that lands on the table, whoever played it.
  const landed = view.trick.length > 0 ? `${view.roundNumber}:${view.trick.length}` : trickKey;
  const seenLanded = useRef(landed);
  useEffect(() => {
    if (landed && landed !== seenLanded.current) playSound("cardPlay", { delay: 0.12, rate: 0.92 + Math.random() * 0.16 });
    seenLanded.current = landed;
  }, [landed]);

  useEffect(() => {
    if (!myTurn) return;
    document.title = "🔔 Your turn · Blobs";
    return () => {
      document.title = "Blobs";
    };
  }, [myTurn]);

  // --- Playing a card ---
  const canPlay = myTurn && view.phase === "Play" && !room.busy;
  const isLegal = (card: Card) => view.playable.some((c) => sameCard(c, card));
  // Tapping lifts a card, tapping again plays it. If only one card is legal it's lifted already.
  const selected = !canPlay ? null : tapped && isLegal(tapped) ? tapped : view.playable.length === 1 ? view.playable[0] : null;

  function refuse(card: Card) {
    setRefused(card);
    vibrate([20, 30, 20]);
    if (refusedTimer.current) clearTimeout(refusedTimer.current);
    refusedTimer.current = setTimeout(() => setRefused(null), REFUSED_MS);
  }

  async function commit(card: Card) {
    if (!canPlay) return;
    if (!isLegal(card)) return refuse(card);
    setTapped(null);
    setRefused(null);
    if (tip) dismissTip(tip);
    await room.act({ type: "play", card });
  }

  function tap(card: Card) {
    if (!canPlay) return;
    if (!isLegal(card)) return refuse(card);
    if (selected && sameCard(selected, card)) return void commit(card);
    setTapped(card);
    playSound("tap", { rate: 1.3 });
    vibrate(8);
  }

  // --- Hints (CPU games) ---
  const turnKey = `${view.roundNumber}:${view.phase}:${me.handCount}:${view.trick.length}`;
  const [hint, setHint] = useState<{ key: string; call?: number; card?: Card } | null>(null);
  const [thinking, setThinking] = useState(false);
  const liveHint = hint?.key === turnKey && myTurn ? hint : null;

  async function askHint() {
    if (!room.solo || thinking) return;
    setThinking(true);
    const move = await room.solo.hint().finally(() => setThinking(false));
    if (!move) return;
    setHint(move.type === "call" ? { key: turnKey, call: move.value } : { key: turnKey, card: move.card });
    if (move.type === "play") setTapped(move.card);
    playSound("reveal", { volume: 0.6, rate: 1.4 });
  }

  // --- Trump reveal: shown big at the start of each round, then it flies to its spot in the header. ---
  const trump = view.trump;
  const trumpInfo = trump ? SUIT_INFO[trump.suit] : null;
  const trumpStyle = cardStyleOf(view, view.dealerId, cosmetics.cards);
  const revealKey = trump ? `${view.roundNumber}:${trump.rank}${trump.suit}` : null;
  // Joining mid-round shouldn't replay the reveal; arriving at the start of one should.
  const [revealed, setRevealed] = useState<string | null>(() => (view.phase === "Call" && view.players.every((p) => p.call === null) && !prefersReducedMotion() ? null : revealKey));
  const [flight, setFlight] = useState<{ dx: number; dy: number; scale: number } | null>(null);
  const bigTrumpRef = useRef<HTMLDivElement>(null);
  const headerTrumpRef = useRef<HTMLSpanElement>(null);
  const revealing = revealKey !== null && revealed !== revealKey && !settings.reducedMotion;

  useEffect(() => {
    if (view.phase !== "Call" || revealed === revealKey) return;
    for (let i = 0; i < me.handCount; i++) playSound("cardPlay", { delay: 0.1 + i * 0.07, rate: 1.25 + i * 0.03, volume: 0.4 });
    playSound("reveal", { delay: 0.35 });
    if (!revealing) return;
    const key = revealKey;
    const t1 = setTimeout(() => {
      const from = bigTrumpRef.current;
      const to = headerTrumpRef.current?.getBoundingClientRect();
      if (!from || !to) return setRevealed(key);
      const a = from.getBoundingClientRect();
      setFlight({
        dx: to.left + to.width / 2 - (a.left + a.width / 2),
        dy: to.top + to.height / 2 - (a.top + a.height / 2),
        scale: to.width / from.offsetWidth,
      });
    }, TRUMP_SHOW_MS);
    const t2 = setTimeout(() => {
      setRevealed(key);
      setFlight(null);
    }, TRUMP_SHOW_MS + TRUMP_FLY_MS);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // `revealing` flips off as soon as the reveal ends; only a new round's key should restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealKey]);

  // --- Words ---
  const ledSuit = view.trick[0]?.card.suit;
  let status: string;
  if (showingLast) status = winnerId === view.you ? "You win the trick!" : `${nameOf(winnerId)} wins the trick!`;
  else if (refused && ledSuit) status = `You have to follow ${SUIT_INFO[ledSuit].name.toLowerCase()}`;
  else if (view.phase === "Recap") status = "Round complete";
  else if (view.phase === "Call") status = myTurn ? (blind ? "Blind call! Will you win it?" : "How many tricks will you win?") : `${nameOf(view.turnId)} is calling…`;
  else if (myTurn) status = view.trick.length === 0 ? "Your lead: play any card" : "Your turn";
  else status = `Waiting for ${nameOf(view.turnId)}…`;
  const loud = showingLast || myTurn;

  const called = view.players.reduce((sum, p) => sum + (p.call ?? 0), 0);
  const allCalled = view.players.every((p) => p.call !== null);
  const balance = called - view.cardsThisRound;

  let tip: Tip | null = null;
  if (room.solo && !revealing && !showingLast && myTurn) {
    if (view.phase === "Call") tip = blind ? null : "call";
    else if (view.phase === "Play") tip = view.trick.length > 0 ? "follow" : me.tricks > 0 ? "exact" : "lead";
  }

  const cardSize = tableCards.length > 5 || count > 5 ? "md" : "lg";

  return (
    <TableRoom>
      <main className="mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden md:max-w-2xl">
        {revealing && trump && trumpInfo && (
          <div aria-hidden className="pointer-events-none fixed inset-0 z-30 grid place-items-center">
            <div className={`absolute inset-0 bg-[#050720]/75 transition-opacity duration-500 ${flight ? "opacity-0" : "anim-fade"}`} />
            {!flight && <div className="rays absolute size-[34rem]" />}
            <div className="relative -mt-24 flex flex-col items-center">
              <div className="anim-pop mb-16 mt-12">
                <div
                  ref={bigTrumpRef}
                  style={{
                    transform: flight ? `translate(${flight.dx}px, ${flight.dy}px) scale(${flight.scale})` : "scale(2)",
                    transition: `transform ${TRUMP_FLY_MS}ms cubic-bezier(0.5, 0, 0.2, 1)`,
                  }}
                >
                  <PlayingCard card={trump} size="lg" minimal styleId={trumpStyle} />
                </div>
              </div>
              <div className={`text-center transition-opacity duration-300 ${flight ? "opacity-0" : "anim-pop"}`}>
                <p className="text-sm font-bold uppercase tracking-widest text-accent">
                  Round {view.roundNumber} of {view.totalRounds}
                </p>
                <p className="text-3xl font-bold">{trumpInfo.name} are trumps</p>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <header className="safe-top flex items-center gap-3 px-3 pb-2">
          <button onClick={() => setMenuOpen(true)} aria-label="Menu" className="icon-btn">
            <Icon name="menu" />
          </button>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="flex gap-1" role="img" aria-label={`Round ${view.roundNumber} of ${view.totalRounds}`}>
              {Array.from({ length: view.totalRounds }, (_, i) => (
                <span key={i} className={`h-1.5 max-w-5 flex-1 rounded-full ${i + 1 < view.roundNumber ? "bg-good" : i + 1 === view.roundNumber ? "bg-accent" : "bg-white/25"}`} />
              ))}
            </div>
            <p className="mt-1 truncate text-base font-bold">
              {view.cardsThisRound} {view.cardsThisRound === 1 ? "trick" : "tricks"}
              {allCalled && (
                <span className={`ml-1.5 text-sm ${balance > 0 ? "text-bad" : "text-good"}`}>
                  {called} called
                </span>
              )}
            </p>
          </div>
          {trump && trumpInfo && (
            <div className="flex items-center gap-1.5" role="img" aria-label={`Trumps are ${trumpInfo.name}`}>
              <span className="text-[0.65rem] font-bold uppercase tracking-wider text-white/80">Trump</span>
              <span ref={headerTrumpRef} className={`inline-flex ${revealing ? "invisible" : ""}`}>
                <PlayingCard card={trump} size="xs" minimal styleId={trumpStyle} />
              </span>
            </div>
          )}
          <button onClick={() => setScoresOpen(true)} aria-label="Scores" className="icon-btn">
            <Icon name="trophy" />
          </button>
        </header>

        {/* Opponents, sitting at the far edge of the table */}
        <section className="relative z-10 flex justify-center gap-1 px-3 pt-1" aria-label="Players">
          {opponents.map((p) => (
            <Seat
              key={p.id}
              ref={(el) => {
                if (el) targetRefs.current.set(p.id, el);
                else targetRefs.current.delete(p.id);
              }}
              player={p}
              serverNow={view.serverNow}
              turn={view.turnId === p.id && !showingLast}
              countdown={view.turnId === p.id ? countdown : null}
              dealer={view.dealerId === p.id}
              phase={view.phase}
              gulp={gulpId === p.id}
              mood={moodOf(p)}
              small={opponents.length > 4}
            />
          ))}
        </section>

        {/* Table */}
        <section className={`felt relative mx-5 mt-3 flex min-h-0 flex-1 flex-col items-center justify-center rounded-[2.5rem] px-3 ${showingLast ? "z-20" : ""}`}>
          {trump && <SuitMark suit={trump.suit} className="pointer-events-none absolute left-1/2 top-1/2 size-40 -translate-x-1/2 -translate-y-1/2 text-black/12" />}
          <div className="absolute inset-x-0 top-2.5 z-10 flex justify-center px-3">
            <div
              key={loud ? status : "quiet"}
              aria-live="polite"
              className={`flex max-w-full items-center gap-2 truncate rounded-full px-4 py-1 text-[0.95rem] font-bold ${showingLast ? "jelly-banner anim-pop" : myTurn ? "anim-pop bg-black/40 text-accent" : "bg-black/25 text-white/90"}`}
            >
              {showingLast && <Avatar look={view.players.find((p) => p.id === winnerId)?.look} size="sm" mood="happy" className="-my-1.5 -ml-2" />}
              <span className="truncate">{status}</span>
              {myTurn && !showingLast && countdown !== null && <TurnTimer left={countdown} />}
            </div>
          </div>

          {view.phase === "Call" && myTurn ? (
            <CallPicker
              view={view}
              busy={room.busy}
              hinted={liveHint?.call ?? null}
              onCall={(value) => {
                dismissTip("call");
                void room.act({ type: "call", value });
              }}
            />
          ) : (
            tableCards.map((pc) => {
              const winner = winnerId === pc.playerId;
              const leading = leadingId === pc.playerId;
              const { x, y } = spot(seatOf(pc.playerId), opponents.length);
              const to = sweeping ? sweep!.to[pc.playerId] : undefined;
              return (
                <div
                  key={`${pc.card.rank}${pc.card.suit}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${50 + x * 33}%`, top: `${54 + y * 25}%`, zIndex: winner || leading ? 5 : undefined }}
                >
                  <div
                    ref={(el) => {
                      if (el) cardRefs.current.set(pc.playerId, el);
                      else cardRefs.current.delete(pc.playerId);
                    }}
                    style={to && ({ "--dx": `${to.dx}px`, "--dy": `${to.dy}px` } as React.CSSProperties)}
                    className={`relative transition-[filter,scale] duration-300 ${to ? "anim-sweep" : ""} ${showingLast && !winner && !to ? "brightness-[.6]" : ""} ${winner && !to ? "scale-115" : ""}`}
                  >
                    <PlayingCard
                      card={pc.card}
                      styleId={cardStyleOf(view, pc.playerId, cosmetics.cards)}
                      size={cardSize}
                      className={`anim-throw ${winner ? "ring-4 ring-accent" : leading ? "ring-[3px] ring-accent/80" : ""}`}
                      style={{ ...cardTilt(pc.card), "--fx": `${x * 60}px`, "--fy": `${y * 230}px` } as React.CSSProperties}
                    />
                    {leading && (
                      <span className="anim-pop absolute -right-2 -top-3 z-10 grid size-6 place-items-center rounded-full bg-accent text-accent-ink shadow" title="Winning so far">
                        <Icon name="crown" className="size-4" />
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
          {!(view.phase === "Call" && myTurn) && tableCards.length === 0 && view.phase === "Call" && (
            <p className="relative text-center text-sm font-semibold text-white/85">
              {called > 0 ? `${called} of ${view.cardsThisRound} tricks called so far` : blind ? "Everyone calls before seeing their card" : "Calls are made in turn"}
            </p>
          )}
          {/* On the table only while it's empty, so a tip never hides the numbers or the cards. */}
          {(tip === "lead" || tip === "exact") && <CoachTip tip={tip} />}
        </section>

        {/* Me */}
        <section className="relative pt-4">
          {(tip === "call" || tip === "follow") && <CoachTip tip={tip} className="top-1" />}
          <div className="flex items-center gap-2.5 px-4">
            <div
              ref={(el) => {
                if (el) targetRefs.current.set(view.you, el);
                else targetRefs.current.delete(view.you);
              }}
              className={`relative ${gulpId === view.you ? "anim-gulp" : ""}`}
            >
              <div className={`relative rounded-full ${cueTurn ? "anim-ring" : ""}`}>
                <Avatar look={me.look} size="md" mood={moodOf(me)} />
              </div>
              <EmoteBubble emote={me.emote} serverNow={view.serverNow} className="-top-9 left-0" />
              {view.dealerId === view.you && (
                <span className="absolute -right-1.5 -top-1">
                  <DealerBadge />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold leading-tight [text-shadow:0_1px_3px_#000a]">{me.name}</p>
              <p className="text-xs font-semibold text-white/80 [text-shadow:0_1px_3px_#000a]">{me.total} {Math.abs(me.total) === 1 ? "point" : "points"}</p>
            </div>
            {room.solo ? (
              <button onClick={askHint} disabled={!myTurn || thinking || showingLast} aria-label="Hint" className="icon-btn">
                <Icon name="bulb" className={`size-6 ${thinking ? "animate-pulse" : ""}`} />
              </button>
            ) : (
              <EmotePicker onPick={(emote) => room.act({ type: "emote", emote })} />
            )}
            <div className="flex flex-col items-center">
              <Tally player={me} phase={view.phase} className="text-xl" />
              <span className="mt-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-white/80">{view.phase === "Call" ? "Your call" : "Won / called"}</span>
            </div>
          </div>
          <div className="pb-[env(safe-area-inset-bottom)]">
            <Hand
              cards={view.myHand}
              faceDown={blind ? me.handCount : 0}
              playable={view.playable}
              selected={selected}
              hinted={liveHint?.card ?? null}
              refused={refused}
              dealKey={view.roundNumber}
              myTurn={myTurn && view.phase === "Play" && !showingLast}
              onTap={tap}
              onFlick={commit}
              disabled={room.busy}
            />
          </div>
        </section>

        <RecapSheet room={room} view={view} hold={showingLast} />
        <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
        <ScoresSheet open={scoresOpen} onClose={() => setScoresOpen(false)} view={view} />
        <Sheet open={menuOpen} title="Paused" onClose={() => setMenuOpen(false)}>
          <div className="space-y-3 pb-2">
            {!room.solo && (
              <p className="text-muted">
                Game code <b className="tracking-[0.3em] text-ink">{view.code}</b>
              </p>
            )}
            <button className="btn btn-primary w-full" onClick={() => setMenuOpen(false)}>
              <Icon name="play" /> Keep playing
            </button>
            <button
              className="btn btn-ghost w-full"
              onClick={() => {
                setMenuOpen(false);
                setSettingsOpen(true);
              }}
            >
              <Icon name="gear" /> Settings
            </button>
            <Link href="/" className="btn btn-ghost w-full" onClick={() => setMenuOpen(false)}>
              <Icon name="home" /> {room.solo ? "Save and exit" : "Back to home"}
            </Link>
            {(room.solo || view.hostId === view.you) && (
              <button
                className="btn btn-danger w-full"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirming(true);
                }}
              >
                {room.solo ? "Quit game" : "End game for everyone"}
              </button>
            )}
            {!room.solo && <p className="text-center text-sm text-muted">If you go, your seat is kept and played for you until you come back.</p>}
          </div>
        </Sheet>
        <ConfirmSheet
          open={confirming}
          title={room.solo ? "Quit this game?" : "End the game?"}
          body={room.solo ? "Your progress in this game will be lost. Save and exit keeps it for later." : "Everyone goes back to the lobby and this game's scores are lost."}
          confirm={room.solo ? "Quit" : "End it"}
          onClose={() => setConfirming(false)}
          onConfirm={() => (room.solo ? room.solo.quit() : void room.act({ type: "reset" }))}
        />
      </main>
    </TableRoom>
  );
}

function CallPicker({ view, busy, hinted, onCall }: { view: RoomView; busy: boolean; hinted: number | null; onCall: (n: number) => void }) {
  const options = Array.from({ length: view.cardsThisRound + 1 }, (_, i) => i);
  const totalCalled = view.players.reduce((sum, p) => sum + (p.call ?? 0), 0);
  return (
    <div className="anim-pop w-full max-w-sm px-1 pt-6">
      <div className="grid grid-cols-4 gap-2.5">
        {options.map((n) => {
          const blocked = n === view.forbiddenCall;
          return (
            <button
              key={n}
              disabled={blocked || busy}
              onClick={() => onCall(n)}
              aria-label={`Call ${n}${n === hinted ? ", suggested" : ""}`}
              className={`btn btn-primary !min-h-16 !text-3xl font-bold tabular-nums ${n === hinted ? "ring-4 ring-good" : ""} disabled:!bg-white/10 disabled:!text-white/30 disabled:!shadow-none`}
            >
              <span className={blocked ? "line-through" : ""}>{n}</span>
            </button>
          );
        })}
      </div>
      {isBlindCall(view) && <p className="mt-3 text-center text-sm font-semibold text-accent">You&apos;ll see your card once everyone has called.</p>}
      <p className="mt-3 text-center text-sm font-semibold text-white/85">
        {view.forbiddenCall !== null
          ? `As dealer you can't call ${view.forbiddenCall} — the total can't equal ${view.cardsThisRound}.`
          : totalCalled > 0
            ? `${totalCalled} of ${view.cardsThisRound} tricks called so far`
            : `${view.cardsThisRound} ${view.cardsThisRound === 1 ? "trick" : "tricks"} up for grabs`}
      </p>
    </div>
  );
}
