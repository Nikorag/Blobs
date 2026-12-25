"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { updateSettings, useSettings } from "@/lib/client/settings";
import { useMusic } from "@/lib/client/useMusic";
import { boardPath, cleanCode, siteOrigin } from "@/lib/client/app";
import { Board } from "./Board";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { TableRoom } from "./TableRoom";

/** Every letter a table code can contain (I and O are never used). */
const LETTERS = [..."ABCDEFGHJKLMNPQRSTUVWXYZ"];

/** The whole big-screen app: type a table's code with the remote, then watch it. */
export function BoardApp() {
  const code = cleanCode(useSearchParams().get("code") ?? "");
  return code.length === 4 ? <Board key={code} code={code} /> : <CodePad />;
}

function CodePad() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const settings = useSettings();
  useMusic("menu");

  function press(letter: string) {
    const next = (code + letter).slice(0, 4);
    setCode(next);
    if (next.length === 4) router.push(boardPath(next));
  }

  // A real keyboard works too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Backspace") setCode((c) => c.slice(0, -1));
      else if (/^[a-z]$/i.test(e.key) && !e.metaKey && !e.ctrlKey) press(e.key.toUpperCase());
    };
    // The remote's Back deletes a letter, and only leaves the app once there are none.
    const onBack = (e: Event) => {
      if (!code) return;
      e.preventDefault();
      setCode(code.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("app:back", onBack);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("app:back", onBack);
    };
  });

  return (
    <TableRoom>
      <main className="grid h-dvh grid-cols-2 items-center gap-20 px-[6vw] py-[5vh]">
        <section className="flex flex-col items-center gap-10 text-center">
          <div className="origin-center scale-150 py-8">
            <Logo />
          </div>
          <h1 className="text-5xl font-bold">Put your game on the big screen</h1>
          <p className="max-w-[40rem] text-4xl leading-snug text-white/85">
            Start a game on your phone with the Blobs app, or at <b className="text-accent">{siteOrigin().replace(/^https?:\/\//, "")}</b>, then enter its code here.
          </p>
          <div className="flex gap-6">
            {(["music", "sound"] as const).map((k) => (
              <button key={k} aria-pressed={settings[k]} onClick={() => updateSettings({ [k]: !settings[k] })} className="btn btn-ghost !min-h-20 !rounded-3xl !px-8 !text-3xl">
                {k === "music" ? "Music" : "Sounds"}: <b className={settings[k] ? "text-good" : "text-bad"}>{settings[k] ? "on" : "off"}</b>
              </button>
            ))}
          </div>
        </section>
        <section className="glass flex flex-col items-center gap-8 rounded-[3rem] p-10" aria-label="Game code">
          <div className="flex gap-5" role="status" aria-label={code ? `Code so far: ${[...code].join(" ")}` : "No letters yet"}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={`grid h-32 w-28 place-items-center rounded-3xl border-4 bg-black/30 text-7xl font-bold text-accent ${i === code.length ? "border-accent" : "border-white/15"}`}
              >
                {code[i] ?? ""}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-6 gap-3">
            {LETTERS.map((letter, i) => (
              <button key={letter} data-pad-default={i === 0 ? "" : undefined} autoFocus={i === 0} onClick={() => press(letter)} className="icon-btn !size-24 !rounded-3xl text-5xl font-bold">
                {letter}
              </button>
            ))}
            <button onClick={() => setCode((c) => c.slice(0, -1))} className="icon-btn col-span-6 !flex !h-20 !w-full items-center justify-center gap-3 !rounded-3xl text-3xl font-bold">
              <Icon name="back" className="size-9" /> Delete
            </button>
          </div>
        </section>
      </main>
    </TableRoom>
  );
}
