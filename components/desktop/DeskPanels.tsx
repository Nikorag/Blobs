"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { boardPath } from "@/lib/client/app";
import { type Settings, updateSettings, useSettings } from "@/lib/client/settings";
import { Icon } from "../Icon";
import { Rules } from "../Rules";
import { DeskDialog } from "./DeskDialog";
import { Glyph, usePad } from "./Glyph";

interface PanelProps {
  onClose: () => void;
  back?: string;
}

const ROWS: { key: keyof Settings; label: string; hint: string }[] = [
  { key: "music", label: "Music", hint: "Background tunes" },
  { key: "sound", label: "Sound effects", hint: "Cards, chimes and round stings" },
  { key: "reducedMotion", label: "Reduce motion", hint: "Calm the animations" },
];

/** The settings that matter to a shared screen. Everyone's phone keeps its own. */
export function DeskSettings({ onClose, back }: PanelProps) {
  const settings = useSettings();
  return (
    <DeskDialog title="Settings" onClose={onClose} back={back}>
      <ul className="space-y-5">
        {ROWS.map(({ key, label, hint }, i) => (
          <li key={key}>
            <button
              role="switch"
              aria-checked={settings[key]}
              data-pad-default={i === 0 ? "" : undefined}
              onClick={() => updateSettings({ [key]: !settings[key] })}
              className="btn btn-ghost !flex !min-h-28 w-full !justify-start !gap-6 !rounded-3xl !px-7 text-left"
            >
              <span className="flex-1">
                <span className="block text-3xl font-bold">{label}</span>
                <span className="block text-2xl font-medium text-white/75">{hint}</span>
              </span>
              <span className={`w-20 text-right text-3xl font-bold ${settings[key] ? "text-good" : "text-white/70"}`}>{settings[key] ? "On" : "Off"}</span>
              <span aria-hidden className={`relative h-12 w-21 shrink-0 rounded-full ${settings[key] ? "bg-good" : "bg-black/45"}`}>
                <span className={`absolute left-1.5 top-1.5 size-9 rounded-full bg-white shadow transition-transform ${settings[key] ? "translate-x-9" : ""}`} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </DeskDialog>
  );
}

export function DeskRules({ onClose, back }: PanelProps) {
  return (
    <DeskDialog title="How to play" onClose={onClose} back={back} wide>
      <div className="[zoom:1.7]">
        <Rules />
      </div>
    </DeskDialog>
  );
}

interface ConfirmProps extends PanelProps {
  title: string;
  body: string;
  yes: string;
  no: string;
  onYes: () => void;
}

export function DeskConfirm({ title, body, yes, no, onYes, onClose, back }: ConfirmProps) {
  return (
    <DeskDialog title={title} onClose={onClose} back={back}>
      <p className="text-3xl leading-snug text-white/85">{body}</p>
      <div className="mt-9 grid grid-cols-2 gap-6">
        <button data-pad-default onClick={onClose} className="btn btn-ghost !min-h-22 !rounded-3xl !text-3xl">{no}</button>
        <button onClick={onYes} className="btn btn-danger !min-h-22 !rounded-3xl !text-3xl">{yes}</button>
      </div>
    </DeskDialog>
  );
}

/** Every letter a table code can contain (I and O are never used). */
const LETTERS = [..."ABCDEFGHJKLMNPQRSTUVWXYZ"];

/** Put a table that somebody started on their phone on this screen. */
export function CodePanel({ onClose }: PanelProps) {
  const router = useRouter();
  const { connected } = usePad();
  const [code, setCode] = useState("");

  function press(letter: string) {
    const next = (code + letter).slice(0, 4);
    setCode(next);
    if (next.length === 4) router.push(boardPath(next));
  }

  // Typing works too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Backspace") setCode((c) => c.slice(0, -1));
      else if (LETTERS.includes(e.key.toUpperCase())) press(e.key.toUpperCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <DeskDialog title="Show a table by code" onClose={onClose} wide>
      <p className="text-3xl text-white/85">Started a game on a phone? Enter its four letters to put the table on this screen.</p>
      <div className="mt-8 flex items-center justify-between gap-14">
        <div className="grid grid-cols-4 gap-4" role="status" aria-label={code ? `Code so far: ${[...code].join(" ")}` : "No letters yet"}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`grid h-32 w-24 place-items-center rounded-3xl border-4 bg-black/30 text-7xl font-bold text-accent ${i === code.length ? "border-accent" : "border-white/15"}`}>
              {code[i] ?? ""}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-6 gap-3">
          {LETTERS.map((letter, i) => (
            <button key={letter} data-pad-default={i === 0 ? "" : undefined} onClick={() => press(letter)} className="icon-btn !size-20 !rounded-2xl text-4xl font-bold">
              {letter}
            </button>
          ))}
          <button data-pad-key="x" onClick={() => setCode((c) => c.slice(0, -1))} className="icon-btn col-span-6 !flex !h-18 !w-full items-center justify-center gap-3 !rounded-2xl text-3xl font-bold">
            {connected ? <Glyph button="x" /> : <Icon name="back" className="size-8" />} Delete
          </button>
        </div>
      </div>
    </DeskDialog>
  );
}
