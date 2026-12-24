"use client";

import { useEffect, useRef } from "react";
import { play } from "@/lib/client/audio";
import { Icon } from "./Icon";

interface Props {
  open: boolean;
  title?: string;
  onClose?: () => void;
  children: React.ReactNode;
}

const DISMISS_PX = 90;

/** Bottom sheet on mobile (drag it down to close), centred card on wide screens. */
export function Sheet({ open, title, onClose, children }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);

  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Move focus into the sheet, and back to where it was afterwards.
  useEffect(() => {
    if (!open) return;
    play("swish");
    const before = document.activeElement as HTMLElement | null;
    if (!panel.current?.contains(before)) panel.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, [open]);

  if (!open) return null;

  const slide = (y: number, animate: boolean) => {
    if (!panel.current) return;
    panel.current.style.transition = animate ? "transform 0.2s ease" : "none";
    panel.current.style.transform = y > 0 ? `translateY(${y}px)` : "";
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" role="dialog" aria-modal aria-label={title}>
      <button aria-label="Close" tabIndex={-1} onClick={onClose} className="anim-fade absolute inset-0 cursor-default bg-[#050720]/70" />
      <div
        ref={panel}
        tabIndex={-1}
        className="anim-sheet safe-bottom relative flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[2rem] border border-white/20 bg-[linear-gradient(180deg,#2b317c,#171c4e_4.5rem)] px-5 pt-3 shadow-[inset_0_2px_0_rgb(255_255_255/0.18),0_-12px_40px_rgb(0_0_0/0.5)] outline-none sm:rounded-[2rem]"
      >
        <div
          className={onClose ? "touch-none sm:touch-auto" : undefined}
          onPointerDown={(e) => {
            if (!onClose || (e.target as Element).closest("button")) return;
            drag.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => drag.current !== null && slide(e.clientY - drag.current, false)}
          onPointerUp={(e) => {
            if (drag.current === null) return;
            const moved = e.clientY - drag.current;
            drag.current = null;
            if (moved > DISMISS_PX) onClose?.();
            else slide(0, true);
          }}
          onPointerCancel={() => {
            drag.current = null;
            slide(0, true);
          }}
        >
          <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/25 sm:hidden" />
          {title && (
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-bold">{title}</h2>
              {onClose && (
                <button onClick={onClose} aria-label="Close" className="icon-btn !size-10">
                  <Icon name="close" className="size-5" />
                </button>
              )}
            </div>
          )}
        </div>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2">{children}</div>
      </div>
    </div>
  );
}
