import { useSyncExternalStore } from "react";

const KEY = "blobs:settings";

export interface Settings {
  /** Sound effects. */
  sound: boolean;
  /** Background music. */
  music: boolean;
  /** Vibration on supported devices. */
  haptics: boolean;
  /** Play with reduced motion even if the device doesn't ask for it. */
  reducedMotion: boolean;
  /** Bigger cards in your hand. */
  largeCards: boolean;
  /** Computer opponents think and clear tricks faster (CPU games only). */
  fastPlay: boolean;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, music: true, haptics: true, reducedMotion: false, largeCards: false, fastPlay: false };

/** Merge whatever was stored over the defaults, ignoring anything of the wrong type. */
export function parseSettings(raw: string | null): Settings {
  const out = { ...DEFAULT_SETTINGS };
  if (!raw) return out;
  try {
    const stored = JSON.parse(raw) as Record<string, unknown>;
    for (const k of Object.keys(out) as (keyof Settings)[]) {
      if (typeof stored[k] === "boolean") out[k] = stored[k];
    }
  } catch {
    // ignore: defaults
  }
  return out;
}

const listeners = new Set<() => void>();
let current: Settings | null = null;

export function getSettings(): Settings {
  if (current) return current;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    // storage blocked: defaults, kept in memory
  }
  return (current = parseSettings(raw));
}

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
  listeners.forEach((l) => l());
}

export function onSettingsChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** True if the player, or their device, has asked for less movement. */
export function prefersReducedMotion(): boolean {
  return getSettings().reducedMotion || (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    onSettingsChange,
    getSettings,
    () => DEFAULT_SETTINGS,
  );
}
