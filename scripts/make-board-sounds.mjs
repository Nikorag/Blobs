#!/usr/bin/env node
/**
 * Makes the two victory sounds only The Board plays: public/audio/boardTrick.mp3 and boardRound.mp3.
 * They are plain notes (a soft mallet with a bell on top) in the table music's key, B flat major, so
 * they sit over it. Needs ffmpeg: node scripts/make-board-sounds.mjs
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RATE = 44100;
const NOTES = { Bb4: 466.16, D5: 587.33, F5: 698.46, Bb5: 932.33, D6: 1174.66, F6: 1396.91 };

/** [seconds in, note, loudness, seconds to fade by 60 dB] */
const SOUNDS = {
  boardTrick: { length: 0.95, notes: [[0, "F5", 0.8, 0.5], [0.09, "Bb5", 0.9, 0.6], [0.18, "D6", 1, 0.75]] },
  boardRound: {
    length: 1.9,
    notes: [
      [0, "Bb4", 0.8, 0.5], [0.11, "D5", 0.8, 0.5], [0.22, "F5", 0.9, 0.5],
      // A short breath, then the whole chord.
      [0.42, "Bb4", 0.6, 1.4], [0.42, "D5", 0.6, 1.4], [0.42, "F5", 0.7, 1.4], [0.42, "Bb5", 1, 1.5], [0.54, "F6", 0.45, 1.3],
    ],
  },
};

/** Overtones of a struck bar: [multiple of the note, loudness, how much faster it fades]. */
const PARTIALS = [[1, 1, 1], [2, 0.28, 1.4], [3, 0.1, 2.2], [4, 0.07, 3]];
const PEAK = 0.67; // the level of the other effects

for (const [name, { length, notes }] of Object.entries(SOUNDS)) {
  const out = new Float32Array(Math.round(length * RATE));
  for (const [at, note, loud, fade] of notes) {
    for (let i = Math.round(at * RATE); i < out.length; i++) {
      const t = i / RATE - at;
      const attack = Math.min(1, t / 0.006);
      for (const [multiple, level, faster] of PARTIALS) {
        out[i] += loud * level * attack * Math.exp((-6.9 * faster * t) / fade) * Math.sin(2 * Math.PI * NOTES[note] * multiple * t);
      }
    }
  }
  const peak = out.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  const tail = 0.03 * RATE; // end on silence, not a click
  for (let i = 0; i < out.length; i++) out[i] *= (PEAK / peak) * Math.min(1, (out.length - 1 - i) / tail);
  const file = fileURLToPath(new URL(`../public/audio/${name}.mp3`, import.meta.url));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-b:a", "80k", file], { input: Buffer.from(out.buffer) });
  console.log(file);
}
