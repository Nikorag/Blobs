"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { forgetTable, tableFor } from "@/lib/client/boardTables";
import { useBoardPlayback } from "@/lib/client/useBoardPlayback";
import { useBoardSounds } from "@/lib/client/useBoardSounds";
import { useRoom } from "@/lib/client/useRoom";
import type { Action, PublicPlayer } from "@/lib/game/types";
import { BoardEnd, BoardGame } from "../Board";
import { Icon, type IconName } from "../Icon";
import { Logo } from "../Logo";
import { TableRoom } from "../TableRoom";
import { DeskDialog } from "./DeskDialog";
import { DeskConfirm, DeskRules, DeskSettings } from "./DeskPanels";
import { DesktopLobby } from "./DesktopLobby";
import { Glyph, Prompts, usePad } from "./Glyph";
import { useCreateTable } from "./useCreateTable";

type Panel = "menu" | "settings" | "rules" | "end" | "leave" | "new" | { remove: PublicPlayer };

const ERROR_MS = 5000;

/**
 * A table on a big screen. It shows what /board/CODE shows on any device, and if this screen created
 * the table it also runs it: computer players, start, end, play again. It never holds a hand.
 */
export function DesktopBoard({ code }: { code: string }) {
  const router = useRouter();
  const [mine] = useState(() => tableFor(code));
  const room = useRoom(code, mine?.secret ?? null, true);
  const { view: latest, status, error, clearError, act } = room;
  const view = useBoardPlayback(latest);
  useBoardSounds(view);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [inMenu, setInMenu] = useState(false);
  const table = useCreateTable();
  const pad = usePad();
  const hosting = !!mine && latest?.hostId === mine.hostId;

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, ERROR_MS);
    return () => clearTimeout(t);
  }, [error, clearError]);

  const send = (action: Action) => {
    if (!room.busy) void act(action);
  };
  const open = (next: Panel) => {
    setInMenu(true);
    setPanel(next);
  };
  /** Back to the menu if that is where this came from. */
  const close = () => {
    setPanel(inMenu && panel !== "menu" ? "menu" : null);
    if (panel === "menu") setInMenu(false);
  };
  const closeAll = () => {
    setPanel(null);
    setInMenu(false);
  };

  /** Hand the table over. If that can't be sent, it stays on the front page to come back to. */
  async function giveUp() {
    if (!hosting || (await act({ type: "leave" }))) forgetTable(code);
  }
  async function leave() {
    closeAll();
    await giveUp();
    router.push("/");
  }
  async function startNew() {
    closeAll();
    if (await table.create()) await giveUp();
  }

  if (status === "notFound" || !view || !latest) {
    return (
      <TableRoom>
        <main className="grid h-dvh place-items-center text-center">
          <div className="flex max-w-[70rem] flex-col items-center gap-8">
            <div className="scale-150 pb-6"><Logo /></div>
            {status === "notFound" ? (
              <>
                <h2 className="text-6xl font-bold">No table called {code}</h2>
                <p className="text-3xl text-white/85">It may have expired, or the code may have a typo.</p>
                <button data-pad-default data-pad-back onClick={() => router.push("/")} className="btn btn-primary !min-h-24 !rounded-[2rem] !px-14 !text-4xl">Back to start</button>
                <Prompts items={[["a", "Select"], ["b", "Back"]]} />
              </>
            ) : (
              <>
                <p className="text-4xl font-semibold text-white/85">{status === "offline" ? "Can't reach the server. Trying again…" : "Finding the table…"}</p>
                {status === "offline" && <button data-pad-default data-pad-back onClick={() => router.push("/")} className="btn btn-ghost !min-h-20 !rounded-3xl !px-10 !text-3xl">Back to start</button>}
              </>
            )}
          </div>
        </main>
      </TableRoom>
    );
  }

  const lobby = view.phase === "Lobby";
  const playing = !lobby && view.phase !== "End";
  const people = latest.players.filter((p) => !p.bot);
  const nextHost = people[0]?.name;
  const handover = !hosting
    ? "The game carries on without this screen."
    : nextHost
      ? `The game carries on, and ${nextHost} will run it from their phone.`
      : "Nobody has joined yet, so the table will close.";
  const back = inMenu ? "Back" : "Close";
  const problem = error ?? table.error;

  const menu: { label: string; icon: IconName; onClick: () => void; danger?: boolean }[] = [
    { label: "Settings", icon: "gear", onClick: () => open("settings") },
    { label: "How to play", icon: "help", onClick: () => open("rules") },
    { label: "New table", icon: "plus", onClick: () => open("new") },
    ...(hosting && playing ? [{ label: "End this game", icon: "close" as const, onClick: () => open("end"), danger: true }] : []),
    { label: "Leave table", icon: "exit", onClick: () => open("leave"), danger: true },
  ];

  return (
    <TableRoom>
      <main inert={panel !== null} className="mx-auto flex h-dvh w-full max-w-[120rem] flex-col gap-5 overflow-hidden px-[3.600rem] pb-[2rem] pt-[2.200rem]">
        {lobby ? (
          <DesktopLobby
            view={latest.phase === "Lobby" ? latest : view}
            hosting={hosting}
            act={send}
            onRemove={(p) => (p.bot ? send({ type: "kick", targetId: p.id }) : setPanel({ remove: p }))}
          />
        ) : view.phase === "End" ? (
          <>
            <BoardEnd view={view} />
            {hosting ? (
              <div className="grid grid-cols-[2fr_1fr_1fr] gap-5 p-1.5">
                <button data-pad-default onClick={() => send({ type: "reset" })} className="btn btn-primary !min-h-22 !rounded-[2rem] !text-4xl">
                  <Icon name="play" className="size-9" /> Play again
                </button>
                <button onClick={() => setPanel("new")} className="btn btn-ghost !min-h-22 !rounded-[2rem] !text-3xl">New table</button>
                <button onClick={() => setPanel("leave")} className="btn btn-ghost !min-h-22 !rounded-[2rem] !text-3xl">Leave</button>
              </div>
            ) : (
              <p className="text-center text-3xl font-semibold text-white/85">{latest.players.find((p) => p.isHost)?.name ?? "The host"} can start another game from their phone</p>
            )}
          </>
        ) : (
          <BoardGame view={view} />
        )}
        <footer className="flex h-14 shrink-0 items-center justify-between">
          {playing ? <p className="text-2xl font-semibold text-white/80">Table <b className="tracking-[0.2em] text-accent">{code}</b></p> : <Prompts items={[["move", "Move"], ["a", "Select"]]} />}
          {/* The key makes it a new button when the game starts or ends, so focus goes to that screen's main button. */}
          <button key={playing ? "playing" : "waiting"} data-pad-key="menu view" onClick={() => { setInMenu(false); setPanel("menu"); }} className="btn btn-ghost !min-h-14 !rounded-2xl !px-6 !text-2xl">
            {pad.connected ? <Glyph button="menu" /> : <Icon name="menu" className="size-7" />} Menu
          </button>
        </footer>
      </main>

      {(problem || status === "offline") && (
        <p role="alert" className="anim-pop fixed inset-x-0 top-[2rem] z-50 mx-auto w-max max-w-[80rem] rounded-3xl border-2 border-bad/50 bg-[#2b1233] px-9 py-4 text-3xl font-bold text-[#ffb3bc]">
          {problem ?? "Connection lost. Trying again…"}
        </p>
      )}

      {panel === "menu" && (
        <DeskDialog title="Menu" onClose={close}>
          <div className="space-y-5">
            <button data-pad-default data-pad-key="menu view" onClick={closeAll} className="btn btn-primary !min-h-22 w-full !rounded-3xl !text-4xl">Back to the {lobby ? "table" : "game"}</button>
            <div className="grid grid-cols-2 gap-5">
              {menu.map((m) => (
                <button key={m.label} onClick={m.onClick} className={`btn ${m.danger ? "btn-danger" : "btn-ghost"} !min-h-20 !rounded-3xl !text-3xl last:odd:col-span-2`}>
                  <Icon name={m.icon} className="size-8" /> {m.label}
                </button>
              ))}
            </div>
            {playing && <p className="text-center text-2xl text-white/75">The game doesn&apos;t stop while this is open.</p>}
          </div>
        </DeskDialog>
      )}
      {panel === "settings" && <DeskSettings onClose={close} back={back} />}
      {panel === "rules" && <DeskRules onClose={close} back={back} />}
      {panel === "end" && (
        <DeskConfirm title="End this game?" body="Everyone goes back to the lobby and this game's scores are lost." yes="End game" no="Keep playing" back={back} onClose={close}
          onYes={() => { closeAll(); send({ type: "reset" }); }} />
      )}
      {panel === "leave" && <DeskConfirm title="Leave this table?" body={handover} yes="Leave table" no="Stay" back={back} onClose={close} onYes={() => void leave()} />}
      {panel === "new" && <DeskConfirm title="Start a new table?" body={`You'll leave table ${code}. ${handover}`} yes="New table" no="Stay" back={back} onClose={close} onYes={() => void startNew()} />}
      {panel !== null && typeof panel === "object" && (
        <DeskConfirm title={`Remove ${panel.remove.name}?`} body="They can join again with the table's code." yes="Remove" no="Keep" onClose={close}
          onYes={() => { closeAll(); send({ type: "kick", targetId: panel.remove.id }); }} />
      )}
    </TableRoom>
  );
}
