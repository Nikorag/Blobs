"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomView } from "@/lib/game/types";
import { boardFrames, pace, type Frame } from "./boardFrames";

/** The view to show right now, given the latest one from the server. See `boardFrames`. */
export function useBoardPlayback(latest: RoomView | null): RoomView | null {
  const [shown, setShown] = useState<RoomView | null>(null);
  const queue = useRef<Frame[]>([]);
  const last = useRef<RoomView | null>(null);
  const freeAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!latest) return;
    if (latest !== last.current) queue.current.push(...boardFrames(last.current, latest));
    last.current = latest;

    const pump = () => {
      if (timer.current || queue.current.length === 0) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        const frame = queue.current.shift()!;
        const queued = queue.current.reduce((ms, f) => ms + f.hold, 0);
        setShown(frame.view);
        freeAt.current = performance.now() + frame.hold * pace(queued);
        pump();
      }, Math.max(0, freeAt.current - performance.now()));
    };
    pump();
  }, [latest]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    },
    [],
  );

  return shown;
}
