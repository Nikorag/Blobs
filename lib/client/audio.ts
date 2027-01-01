import { getSettings, onSettingsChange } from "./settings";

/**
 * Sound effects and music through the Web Audio API. Effects are small files in public/audio,
 * fetched after the first tap; until one has arrived (or if it can't load) the matching synthesised
 * recipe below plays instead, so the game is never silent when it shouldn't be.
 */
export type Sfx =
  | "tap" | "swish" | "cardPlay" | "reveal" | "yourTurn" | "trickWin" | "trickLost"
  | "blob" | "spotOn" | "gameWin" | "gameLose" | "coin" | "unlock"
  // Only The Board plays these; scripts/make-board-sounds.mjs makes the files.
  | "boardTrick" | "boardRound";

/** Playback level of each file. The files themselves are all levelled to the same peak. */
const LEVELS: Record<Sfx, number> = {
  tap: 0.35, swish: 0.25, cardPlay: 0.75, reveal: 0.5, yourTurn: 0.45, trickWin: 0.6, trickLost: 0.3,
  blob: 0.6, spotOn: 0.6, gameWin: 0.8, gameLose: 0.6, coin: 0.4, unlock: 0.55,
  boardTrick: 0.5, boardRound: 0.6,
};

interface Note {
  /** Seconds after the sound starts. */
  at: number;
  freq: number;
  /** Seconds. */
  dur: number;
  type?: OscillatorType;
  gain?: number;
  /** Glide to this frequency over the note. */
  to?: number;
}

export const RECIPES: Record<Sfx, Note[]> = {
  swish: [{ at: 0, freq: 500, to: 900, dur: 0.06, type: "sine", gain: 0.04 }],
  reveal: [{ at: 0, freq: 392, to: 784, dur: 0.3, type: "sine", gain: 0.16 }],
  gameLose: [
    { at: 0, freq: 392, dur: 0.2, type: "triangle", gain: 0.18 },
    { at: 0.2, freq: 330, dur: 0.2, type: "triangle", gain: 0.18 },
    { at: 0.4, freq: 262, dur: 0.4, type: "triangle", gain: 0.18 },
  ],
  coin: [
    { at: 0, freq: 1568, dur: 0.06, type: "triangle", gain: 0.12 },
    { at: 0.06, freq: 2093, dur: 0.18, type: "triangle", gain: 0.12 },
  ],
  unlock: [
    { at: 0, freq: 784, dur: 0.12, type: "sine", gain: 0.18 },
    { at: 0.1, freq: 1175, dur: 0.12, type: "sine", gain: 0.18 },
    { at: 0.2, freq: 1568, dur: 0.35, type: "sine", gain: 0.18 },
  ],
  tap: [{ at: 0, freq: 660, dur: 0.04, type: "triangle", gain: 0.12 }],
  cardPlay: [
    { at: 0, freq: 220, to: 90, dur: 0.07, type: "square", gain: 0.09 },
    { at: 0, freq: 1400, to: 500, dur: 0.03, type: "triangle", gain: 0.07 },
  ],
  yourTurn: [
    { at: 0, freq: 784, dur: 0.14, type: "sine", gain: 0.22 },
    { at: 0.14, freq: 1175, dur: 0.22, type: "sine", gain: 0.22 },
  ],
  trickWin: [
    { at: 0, freq: 523, dur: 0.1, type: "triangle", gain: 0.2 },
    { at: 0.09, freq: 659, dur: 0.1, type: "triangle", gain: 0.2 },
    { at: 0.18, freq: 784, dur: 0.22, type: "triangle", gain: 0.2 },
  ],
  trickLost: [{ at: 0, freq: 330, to: 262, dur: 0.16, type: "sine", gain: 0.1 }],
  blob: [
    { at: 0, freq: 330, to: 110, dur: 0.35, type: "sawtooth", gain: 0.14 },
    { at: 0.12, freq: 247, to: 82, dur: 0.35, type: "square", gain: 0.08 },
  ],
  boardTrick: [
    { at: 0, freq: 698, dur: 0.2, type: "triangle", gain: 0.18 },
    { at: 0.09, freq: 932, dur: 0.24, type: "triangle", gain: 0.18 },
    { at: 0.18, freq: 1175, dur: 0.45, type: "triangle", gain: 0.2 },
  ],
  boardRound: [
    { at: 0, freq: 466, dur: 0.16, type: "triangle", gain: 0.18 },
    { at: 0.11, freq: 587, dur: 0.16, type: "triangle", gain: 0.18 },
    { at: 0.22, freq: 698, dur: 0.2, type: "triangle", gain: 0.18 },
    { at: 0.42, freq: 587, dur: 0.7, type: "triangle", gain: 0.12 },
    { at: 0.42, freq: 932, dur: 0.75, type: "triangle", gain: 0.2 },
  ],
  spotOn: [
    { at: 0, freq: 659, dur: 0.09, type: "triangle", gain: 0.2 },
    { at: 0.08, freq: 880, dur: 0.09, type: "triangle", gain: 0.2 },
    { at: 0.16, freq: 1319, dur: 0.24, type: "triangle", gain: 0.2 },
  ],
  gameWin: [
    { at: 0, freq: 523, dur: 0.14, type: "triangle", gain: 0.22 },
    { at: 0.14, freq: 659, dur: 0.14, type: "triangle", gain: 0.22 },
    { at: 0.28, freq: 784, dur: 0.14, type: "triangle", gain: 0.22 },
    { at: 0.42, freq: 1047, dur: 0.5, type: "triangle", gain: 0.24 },
  ],
};

let ctx: AudioContext | null = null;
let effects: GainNode | null = null;
let music: GainNode | null = null;
const buffers = new Map<string, AudioBuffer>();
const loading = new Map<string, Promise<AudioBuffer | null>>();

function context(): AudioContext | null {
  if (ctx) return ctx;
  const Ctor = typeof window === "undefined" ? undefined : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!Ctor) return null;
  try {
    // On iPhone: obey the silent switch, and don't stop music the player already has on.
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "ambient";
    ctx = new Ctor();
  } catch {
    return null;
  }
  effects = ctx.createGain();
  effects.connect(ctx.destination);
  music = ctx.createGain();
  music.connect(ctx.destination);
  // Nothing plays, or uses the battery, while the game is in the background.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void ctx?.suspend().catch(() => {});
    else if (wanted()) void ctx?.resume().catch(() => {});
  });
  onSettingsChange(() => {
    if (wanted()) unlockAudio();
    else void ctx?.suspend().catch(() => {});
    syncMusic();
  });
  return ctx;
}

const wanted = () => getSettings().sound || getSettings().music;

function load(file: string): Promise<AudioBuffer | null> {
  let p = loading.get(file);
  if (!p) {
    p = fetch(`/audio/${file}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => ctx!.decodeAudioData(data))
      .then((buffer) => {
        buffers.set(file, buffer);
        return buffer;
      })
      .catch(() => {
        loading.delete(file); // allow another try later
        return null;
      });
    loading.set(file, p);
  }
  return p;
}

/**
 * Browsers, iOS Safari especially, only start audio from a user gesture. Call this on the first
 * tap or key press; sounds requested before then are quietly dropped.
 */
export function unlockAudio(): void {
  if (!wanted()) return;
  const c = context();
  if (!c || document.hidden) return;
  if (c.state === "running") {
    if (getSettings().sound && loading.size < 2) for (const name of Object.keys(LEVELS)) void load(name);
    return;
  }
  void c
    .resume()
    .then(() => {
      if (getSettings().sound) for (const name of Object.keys(LEVELS)) void load(name);
      syncMusic();
    })
    .catch(() => {});
}

export interface PlayOptions {
  /** Seconds from now. */
  delay?: number;
  /** Playback speed, which also shifts the pitch. */
  rate?: number;
  /** Multiplies the usual level. */
  volume?: number;
}

export function play(name: Sfx, { delay = 0, rate = 1, volume = 1 }: PlayOptions = {}): void {
  if (typeof document === "undefined" || document.hidden) return; // nothing plays in a background tab
  if (!getSettings().sound) return;
  const c = context();
  if (!c || !effects || c.state !== "running") return;
  const start = c.currentTime + 0.01 + delay;
  const buffer = buffers.get(name);
  if (buffer) {
    const source = c.createBufferSource();
    const gain = c.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = LEVELS[name] * volume;
    source.connect(gain).connect(effects);
    source.start(start);
    return;
  }
  for (const n of RECIPES[name]) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = n.type ?? "sine";
    const t0 = start + n.at;
    osc.frequency.setValueAtTime(n.freq * rate, t0);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to * rate, t0 + n.dur);
    const peak = (n.gain ?? 0.15) * volume;
    // A fast attack and an exponential fade avoid clicks.
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
    osc.connect(gain).connect(effects);
    osc.start(t0);
    osc.stop(t0 + n.dur + 0.02);
  }
}

// --- Music -------------------------------------------------------------------

export type Track = "menu" | "table";

/**
 * Loop length in seconds: a whole number of bars. Each file carries at least a tenth of a second of the loop
 * either side of it, so however much padding a browser's decoder adds the join stays seamless.
 */
const LOOPS: Record<Track, { file: string; length: number; level: number }> = {
  // Saved copies are served first (public/sw.js), so a recut track needs a new file name to match its length.
  menu: { file: "music-menu", length: 27.69701, level: 0.32 },
  table: { file: "music-table-16", length: 43.63807, level: 0.26 },
};
const LOOP_PAD = 0.1;
const FADE = 0.6;

let track: Track | null = null;
let playing: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | null = null;
let settle: ReturnType<typeof setTimeout> | null = null;

/** Choose the background track. Quick changes (one screen handing over to the next) don't restart it. */
export function setMusic(next: Track | null): void {
  track = next;
  if (settle) clearTimeout(settle);
  settle = setTimeout(syncMusic, 120);
}

function syncMusic(): void {
  const c = ctx;
  if (!c || !music) return;
  const want = getSettings().music ? track : null;
  if (playing && playing.track !== want) {
    const { source, gain } = playing;
    gain.gain.cancelScheduledValues(c.currentTime);
    gain.gain.setTargetAtTime(0, c.currentTime, FADE / 3);
    source.stop(c.currentTime + FADE * 2);
    playing = null;
  }
  if (!want || playing || c.state !== "running") return;
  const { file, length, level } = LOOPS[want];
  const buffer = buffers.get(file);
  if (!buffer) {
    void load(file).then((b) => b && syncMusic());
    return;
  }
  const source = c.createBufferSource();
  const gain = c.createGain();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = LOOP_PAD;
  source.loopEnd = LOOP_PAD + length;
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(level, c.currentTime + FADE);
  source.connect(gain).connect(music);
  source.start(0, LOOP_PAD);
  playing = { track: want, source, gain };
}

/** Dip the music for a moment so a big sting has room. */
export function duckMusic(seconds: number): void {
  if (!ctx || !music) return;
  const t = ctx.currentTime;
  music.gain.cancelScheduledValues(t);
  music.gain.setTargetAtTime(0.25, t, 0.08);
  music.gain.setTargetAtTime(1, t + seconds, 0.4);
}
