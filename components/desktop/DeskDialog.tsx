"use client";

import { useEffect, useRef } from "react";
import { play } from "@/lib/client/audio";
import { Icon } from "../Icon";
import { Prompts } from "./Glyph";

interface Props {
  title: string;
  onClose: () => void;
  /** What B does, when it isn't simply closing. */
  back?: string;
  wide?: boolean;
  children: React.ReactNode;
}

/** A window over the board. While it is open, the controller, keyboard and mouse can only reach what's in it. */
export function DeskDialog({ title, onClose, back = "Close", wide = false, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    play("swish");
    const before = document.activeElement as HTMLElement | null;
    const el = box.current;
    (el?.querySelector<HTMLElement>("[data-pad-default]:not(:disabled)") ?? el?.querySelector<HTMLElement>("button:not(:disabled)"))?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label={title} data-pad-scope className="fixed inset-0 z-40 grid place-items-center">
      <div aria-hidden onClick={onClose} className="anim-fade absolute inset-0 bg-[#050720]/80" />
      <div
        ref={box}
        className={`anim-pop relative flex max-h-[60rem] flex-col gap-7 rounded-[2.5rem] border border-white/20 bg-[linear-gradient(180deg,#2b317c,#171c4e_9rem)] p-10 shadow-[inset_0_2px_0_rgb(255_255_255/0.18),0_2rem_5rem_rgb(0_0_0/0.6)] ${wide ? "w-[86rem]" : "w-[52rem]"}`}
      >
        <header className="flex items-center justify-between gap-6">
          <h2 className="text-5xl font-bold">{title}</h2>
          <button onClick={onClose} data-pad-back aria-label={back} className="icon-btn !size-16 !rounded-2xl">
            <Icon name="close" className="size-8" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">{children}</div>
        <Prompts items={[["move", "Move"], ["a", "Select"], ["b", back]]} />
      </div>
    </div>
  );
}
