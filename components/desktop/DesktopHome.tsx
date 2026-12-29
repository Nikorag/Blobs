"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, pollRoom } from "@/lib/client/api";
import { boardPath, siteOrigin } from "@/lib/client/app";
import { type BoardTable, boardTables, forgetTable } from "@/lib/client/boardTables";
import { exitGame } from "@/lib/client/exitGame";
import { useMusic } from "@/lib/client/useMusic";
import { Avatar } from "../Avatar";
import { Icon } from "../Icon";
import { Logo } from "../Logo";
import { QRCode } from "../QRCode";
import { CodePanel, DeskRules, DeskSettings } from "./DeskPanels";
import { Prompts } from "./Glyph";
import { useCreateTable } from "./useCreateTable";

const STEPS = ["Create a table on this screen", "Scan its code with your phone", "Everyone taps ready, then start the game here"];

/** The front page on a big screen. There is nothing to play here: it starts, or shows, a table for people's phones. */
export function DesktopHome() {
  useMusic("menu");
  const [panel, setPanel] = useState<"code" | "settings" | "rules" | null>(null);
  const { create, busy, error } = useCreateTable();
  const [last, setLast] = useState<BoardTable | null>(() => boardTables()[0] ?? null);
  const site = siteOrigin();

  // Offer the last table only while it still exists and is still ours to run.
  useEffect(() => {
    if (!last) return;
    let cancelled = false;
    pollRoom(last.code, null, -1)
      .then(({ view }) => view?.hostId === last.hostId)
      .catch((err) => !(err instanceof ApiError && err.status === 404))
      .then((ours) => {
        if (ours) return;
        forgetTable(last.code);
        if (!cancelled) setLast(null);
      });
    return () => {
      cancelled = true;
    };
  }, [last]);

  const close = () => setPanel(null);
  return (
    <>
      <main inert={panel !== null} className="relative isolate h-dvh overflow-hidden">
        <div aria-hidden className="absolute inset-0 -z-20 bg-[linear-gradient(180deg,#0f1f55_35%,#123a4c_65%,#0b1238)]" />
        <div className="relative mx-auto flex h-full max-w-[120rem] items-stretch">
          <section className="relative w-[50rem] shrink-0" aria-label="Blobs">
            <div aria-hidden className="absolute inset-y-0 -left-24 right-0 -z-10 bg-cover bg-[center_100%] [mask-image:linear-gradient(90deg,transparent,#000_14%,#000_78%,transparent)]" style={{ backgroundImage: "url(/art/home.webp)" }} />
            <div className="absolute inset-x-0 top-[6.500rem] flex flex-col items-center">
              <div className="scale-[1.75] pb-6">
                <Logo wordmark />
              </div>
              <p className="plate mt-6 rounded-full px-8 py-2 text-3xl font-semibold">Call it. Win it. Don&apos;t get blobbed.</p>
            </div>
            <div aria-hidden className="absolute inset-x-0 bottom-[10.500rem] flex items-end justify-center gap-3 pr-0">
              <Avatar index={1} size="xl" className="anim-jiggle -rotate-6" />
              <Avatar index={0} size="hero" mood="happy" className="anim-jiggle" />
              <Avatar index={3} size="xl" className="anim-jiggle rotate-6" />
            </div>
          </section>

          <section className="flex min-w-0 flex-1 flex-col justify-between py-[3rem] pr-[3.600rem]">
            <div>
              <p className="text-3xl font-bold uppercase tracking-widest text-accent">The Board</p>
              <h2 className="mt-2 text-6xl font-bold leading-tight">This is the table.<br />Your phones hold the cards.</h2>
            </div>
            <nav aria-label="Start" className="space-y-5">
              {last && (
                <Link href={boardPath(last.code)} data-pad-default className="btn btn-primary !min-h-28 w-full !rounded-[2rem] !text-4xl">
                  <Icon name="play" className="size-10" /> Back to table <span className="tracking-[0.2em]">{last.code}</span>
                </Link>
              )}
              <button data-pad-default={last ? undefined : ""} disabled={busy} onClick={() => void create()} className={`btn w-full !rounded-[2rem] !text-4xl ${last ? "btn-second !min-h-24" : "btn-primary !min-h-32"}`}>
                <Icon name="friends" className="size-10" /> {busy ? "Creating…" : last ? "Create a new table" : "Create a table"}
              </button>
              <button onClick={() => setPanel("code")} className="btn btn-ghost !min-h-22 w-full !rounded-[2rem] !text-3xl">
                <Icon name="tv" className="size-9" /> Show a table by code
              </button>
              <div className="grid grid-cols-[1fr_1.25fr_1fr_0.8fr] gap-4">
                <button onClick={() => setPanel("settings")} className="btn btn-ghost !min-h-20 !rounded-3xl !text-2xl">
                  <Icon name="gear" className="size-8" /> Settings
                </button>
                <button onClick={() => setPanel("rules")} className="btn btn-ghost !min-h-20 !rounded-3xl !text-2xl">
                  <Icon name="help" className="size-8" /> How to play
                </button>
                <Link href="/privacy" className="btn btn-ghost !min-h-20 !rounded-3xl !text-2xl">
                  <Icon name="lock" className="size-8" /> Privacy
                </Link>
                <button onClick={exitGame} className="btn btn-ghost !min-h-20 !rounded-3xl !text-2xl">
                  <Icon name="exit" className="size-8" /> Exit
                </button>
              </div>
              {error && <p role="alert" className="rounded-2xl bg-[#3a1233] px-6 py-3 text-center text-2xl font-semibold text-[#ffb3bc]">{error}</p>}
            </nav>
            <aside className="glass flex items-center gap-8 rounded-[2rem] p-7" aria-label="Play from your phone">
              <QRCode value={site} label="QR code to open Blobs on a phone" className="w-46 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-3xl font-bold">Want to play? Use your phone</h3>
                <ol className="mt-3 space-y-1.5 text-2xl text-white/85">
                  {STEPS.map((step, i) => (
                    <li key={step} className="flex gap-3">
                      <b className="w-5 text-accent">{i + 1}</b> {step}
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-2xl text-white/85">
                  Or open <b className="text-accent">{site.replace(/^https?:\/\//, "")}</b> on your phone to play solo.
                </p>
              </div>
            </aside>
            <Prompts items={[["move", "Move"], ["a", "Select"]]} />
          </section>
        </div>
      </main>
      {panel === "code" && <CodePanel onClose={close} />}
      {panel === "settings" && <DeskSettings onClose={close} />}
      {panel === "rules" && <DeskRules onClose={close} />}
    </>
  );
}
