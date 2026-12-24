"use client";

import { useEffect } from "react";
import { APP } from "@/lib/client/app";
import { play, unlockAudio } from "@/lib/client/audio";

/** Starts audio on the first gesture and gives every button a click. Renders nothing. */
export function AudioUnlock() {
  useEffect(() => {
    // The big-screen app is silent and ships no audio: the phones make the noise.
    if (APP === "board") return;
    const unlock = () => unlockAudio();
    const click = (e: MouseEvent) => {
      unlockAudio();
      if (e.target instanceof Element && e.target.closest(".btn:not(:disabled), .icon-btn:not(:disabled)")) play("tap");
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
    window.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("click", click, true);
    };
  }, []);
  return null;
}
