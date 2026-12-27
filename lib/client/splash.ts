/** What the studio splash is doing, for the desktop screens: they show how to skip it, and hold input back until it has gone. */
export type SplashPhase = "check" | "show" | "fade" | "done";

let phase: SplashPhase = "check";
let skip: () => void = () => {};
const listeners = new Set<() => void>();

export function setSplash(next: SplashPhase, onSkip: () => void): void {
  phase = next;
  skip = onSkip;
  listeners.forEach((l) => l());
}

export const getSplash = (): SplashPhase => phase;
export const skipSplash = (): void => skip();
export function onSplash(cb: () => void): () => void {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
