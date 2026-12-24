"use client";

import { useEffect } from "react";
import { setMusic, type Track } from "./audio";

/** Play this track while the screen is showing. */
export function useMusic(track: Track): void {
  useEffect(() => {
    setMusic(track);
    return () => setMusic(null);
  }, [track]);
}
