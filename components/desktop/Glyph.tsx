"use client";

import { useSyncExternalStore } from "react";
import { pads } from "@/lib/client/desktop";
import { glyph, type PadButton, type PadInfo } from "@/lib/padkit/padkit";

const NONE: PadInfo = { connected: false, family: "xbox", id: "" };

/** The controller in use right now. */
export const usePad = (): PadInfo => useSyncExternalStore(pads.subscribe, pads.getInfo, () => NONE);

/** PlayStation's face buttons are shapes, drawn so they look the same in every font. */
const SHAPES: Partial<Record<PadButton, React.ReactNode>> = {
  a: <path d="M7 7l10 10M17 7L7 17" />,
  b: <circle cx="12" cy="12" r="6" />,
  x: <rect x="6.5" y="6.5" width="11" height="11" rx="0.5" />,
  y: <path d="M12 5.500l6.500 11.300h-13z" />,
};
const DPAD = <path d="M9.500 4h5v5.500H20v5h-5.500V20h-5v-5.500H4v-5h5.500z" fill="currentColor" stroke="none" />;
const LINES = <path d="M7 8.500h10M7 12h10M7 15.500h10" />;

/** A button as it looks on the controller in use. "move" is the d-pad. */
export function Glyph({ button, className = "" }: { button: PadButton | "move"; className?: string }) {
  const { family } = usePad();
  const g = button === "move" ? { name: "D-pad", label: "", color: undefined } : glyph(button, family);
  const shape = button === "move" ? DPAD : button === "menu" ? LINES : family === "playstation" ? SHAPES[button] : null;
  return (
    <span
      role="img"
      aria-label={g.name}
      data-glyph={g.name}
      data-family={family}
      className={`inline-grid h-[1.55em] shrink-0 place-items-center rounded-full border-[0.09em] border-white/35 bg-[#12143a] align-middle font-bold leading-none text-white shadow-[0_0.1em_0_rgb(0_0_0/0.5)] ${shape || g.color ? "w-[1.55em]" : "min-w-[1.55em] px-[0.4em]"} ${className}`}
      style={{ color: g.color }}
    >
      {shape ? (
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="size-[1.15em]">
          {shape}
        </svg>
      ) : (
        <span className="text-[0.9em]">{g.label}</span>
      )}
    </span>
  );
}

/** What the controller does here. Without one, how to start using one. */
export function Prompts({ items }: { items: [PadButton | "move", string][] }) {
  const { connected } = usePad();
  if (!connected) return <p className="text-2xl font-semibold text-white/70">Press any button on a controller to use it</p>;
  return (
    <ul className="flex items-center gap-8 text-2xl font-bold" aria-label="Controls">
      {items.map(([button, label]) => (
        <li key={button} className="flex items-center gap-2.5">
          <Glyph button={button} /> {label}
        </li>
      ))}
    </ul>
  );
}
