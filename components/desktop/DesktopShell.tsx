"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Component, useEffect, useState, useSyncExternalStore } from "react";
import { boardPath } from "@/lib/client/app";
import { play } from "@/lib/client/audio";
import { pads } from "@/lib/client/desktop";
import { desktopRoute } from "@/lib/client/desktopRoute";
import { getSplash, onSplash, skipSplash } from "@/lib/client/splash";
import { FocusNav, type PadDirection } from "@/lib/padkit/padkit";
import { Logo } from "../Logo";
import { useZonto } from "../ZontoProvider";
import { DesktopBoard } from "./DesktopBoard";
import { DesktopHome } from "./DesktopHome";
import { Glyph, Prompts, usePad } from "./Glyph";

const ARROWS: Record<string, PadDirection> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
const GONE_MS = 8000;

/** Everything a desktop or TV browser shows: the board's front page, a table, or the privacy page. */
export default function DesktopShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const route = desktopRoute(usePathname(), useSearchParams().get("code"));
  const { pendingLobby, clearPendingLobby } = useZonto();
  const splash = useSyncExternalStore(onSplash, getSplash, getSplash);
  const splashing = splash !== "done";
  
  // An accepted Zonto lobby invite: on a phone it takes a seat, here it shows the table.
  useEffect(() => {
    if (!pendingLobby) return;
    clearPendingLobby();
    router.push(boardPath(pendingLobby));
  }, [pendingLobby, clearPendingLobby, router]);

  useEffect(() => {
    const nav = new FocusNav(pads, {
      onFeedback: (kind) => kind !== "press" && play("tap", { volume: 0.5, rate: kind === "move" ? 1.4 : 0.8 }),
    });
    pads.start();
    nav.start();
    // Arrow keys do what the d-pad does: some TV browsers send them from the remote.
    const onKey = (e: KeyboardEvent) => {
      if (getSplash() !== "done") {
        if (e.key === "Tab") return;
        e.preventDefault();
        return skipSplash();
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        const backs = document.querySelectorAll<HTMLElement>("[data-pad-back]");
        backs[backs.length - 1]?.click();
      } else if (ARROWS[e.key]) {
        e.preventDefault();
        nav.move(ARROWS[e.key]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      nav.stop();
      pads.stop();
    };
  }, []);

  // Sits above the navigation, so skipping the splash never presses what's behind it.
  useEffect(() => {
    if (!splashing) return;
    return pads.pushLayer({
      onPress: () => {
        skipSplash();
        return true;
      },
    });
  }, [splashing]);

  return (
    <>
      <Guard>
        {route.screen === "page" ? (
          <div data-desk-page className="h-dvh overflow-y-auto">
            {children}
            <div className="fixed bottom-[2rem] right-[3.600rem] flex flex-col items-end gap-5">
              <button data-pad-default data-pad-back onClick={() => router.push("/")} className="btn btn-primary !min-h-20 !rounded-3xl !px-12 !text-3xl">Back</button>
              <div className="plate rounded-2xl px-6 py-3">
                <Prompts items={[["rs", "Scroll"], ["b", "Back"]]} />
              </div>
            </div>
          </div>
        ) : route.screen === "board" ? (
          <DesktopBoard key={route.code} code={route.code} />
        ) : (
          <DesktopHome />
        )}
      </Guard>
      <PadGone />
      {splash === "show" && <SkipHint />}
    </>
  );
}

function SkipHint() {
  const { connected } = usePad();
  if (!connected) return null;
  return (
    <p className="fixed bottom-[2rem] right-[3.600rem] z-[101] flex items-center gap-3 rounded-full bg-black/45 px-6 py-3 text-2xl font-bold">
      <Glyph button="a" /> Skip
    </p>
  );
}

/** Says so when the controller drops out. Nothing needs pausing: the game is on people's phones. */
function PadGone() {
  const { connected } = usePad();
  const [gone, setGone] = useState(false);
  useEffect(() => pads.onDisconnect(() => setGone(true)), []);
  useEffect(() => {
    if (!gone) return;
    const t = setTimeout(() => setGone(false), GONE_MS);
    return () => clearTimeout(t);
  }, [gone]);
  if (!gone || connected) return null;
  return (
    <p role="status" className="anim-pop plate fixed inset-x-0 top-[2rem] z-50 mx-auto w-max rounded-3xl px-9 py-4 text-3xl font-bold">
      Controller disconnected. The game carries on: reconnect it any time.
    </p>
  );
}

/** Keeps a crash on one screen from taking the controller down with it. */
class Guard extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("[blobs] board render error:", error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid h-dvh place-items-center text-center">
        <div className="flex flex-col items-center gap-8">
          <Logo />
          <h1 className="text-6xl font-bold">That didn&apos;t go to plan</h1>
          <p className="text-3xl text-white/85">The game is safe on everyone&apos;s phones.</p>
          <button data-pad-default onClick={() => location.reload()} className="btn btn-primary !min-h-24 !rounded-[2rem] !px-14 !text-4xl">Try again</button>
        </div>
      </main>
    );
  }
}
