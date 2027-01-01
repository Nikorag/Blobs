"use client";

import { play } from "@/lib/client/audio";

export const BLIND_LABEL = "Blind last call";
export const BLIND_HINT = "In the one-card round, call before you see your card.";

/** Turns the blind last call on or off for this game. Without `onChange` it only shows which was chosen. */
export function BlindSwitch({ on, onChange, disabled }: { on: boolean; onChange?: (on: boolean) => void; disabled?: boolean }) {
  const text = (
    <span className="min-w-0 flex-1">
      <span className="block font-bold">{BLIND_LABEL}</span>
      <span className="block text-xs text-muted">{BLIND_HINT}</span>
    </span>
  );
  if (!onChange) {
    return (
      <div className="glass flex w-full items-center gap-3 rounded-2xl p-3">
        {text}
        <span className={`text-sm font-bold ${on ? "text-good" : "text-muted"}`}>{on ? "On" : "Off"}</span>
      </div>
    );
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => {
        onChange(!on);
        play("tap");
      }}
      className="glass flex w-full items-center gap-3 rounded-2xl p-3 text-left"
    >
      {text}
      <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-good" : "bg-black/40"}`}>
        <span className={`absolute left-1 top-1 size-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}
