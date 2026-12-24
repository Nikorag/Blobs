"use client";

import { ZontoAchievementsModal } from "@zonto/sdk/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { APP, roomPath } from "@/lib/client/app";
import { ApiError, createRoom, joinRoom } from "@/lib/client/api";
import { play } from "@/lib/client/audio";
import { useIdentity, vibrate } from "@/lib/client/identity";
import { useMusic } from "@/lib/client/useMusic";
import type { Slot } from "@/lib/cosmetics/catalog";
import { defaultLook } from "@/lib/game/look";
import { dailyReady, localDay, questsFor } from "@/lib/progress/progress";
import { clearSolo, useSoloSave, useSoloSaveBroken } from "@/lib/solo/save";
import { Avatar } from "./Avatar";
import { BlobSheet } from "./BlobSheet";
import { useCosmetics } from "./CosmeticsProvider";
import { Coin, Icon, type IconName } from "./Icon";
import { LeaderboardsSheet } from "./LeaderboardsSheet";
import { LevelBadge } from "./LevelBadge";
import { Logo } from "./Logo";
import { NameField } from "./NameField";
import { ProfileSheet } from "./ProfileSheet";
import { DailySheet, QuestsSheet } from "./RewardsSheets";
import { Rules } from "./Rules";
import { SettingsSheet } from "./SettingsSheet";
import { Sheet } from "./Sheet";
import { SoloSetup } from "./SoloSetup";
import { StoreSheet } from "./StoreSheet";
import { useZonto } from "./ZontoProvider";

type Panel = "solo" | "friends" | "profile" | "blob" | "daily" | "quests" | "ranks" | "rules" | "settings" | "achievements";

const problem = (err: unknown, missing: string) => (err instanceof ApiError ? (err.status === 404 ? missing : err.message) : "Something went wrong. Check your connection and try again.");

export function Home() {
  const router = useRouter();
  const identity = useIdentity();
  const zonto = useZonto();
  const cosmetics = useCosmetics();
  useMusic("menu");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [shop, setShop] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pokes, setPokes] = useState(0);
  const soloSave = useSoloSave();
  const soloBroken = useSoloSaveBroken();
  const resumable = soloSave && soloSave.room.phase !== "End" ? soloSave : null;
  const { pendingLobby, clearPendingLobby } = zonto;
  const close = () => setPanel(null);

  // Next keeps this page alive while you play. Come back to the front of it, not to an open sheet.
  useLayoutEffect(
    () => () => {
      setPanel(null);
      setShop(null);
      setError(null);
    },
    [],
  );

  // Launched from an accepted Zonto lobby invite: skip the menus and take the seat.
  useEffect(() => {
    if (!pendingLobby || !identity) return;
    clearPendingLobby();
    const seat = (zonto.player?.gamertag ?? identity.name).slice(0, 16);
    joinRoom(pendingLobby, identity.id, seat)
      .then((res) => router.push(roomPath(res.code)))
      .catch((err) => setError(problem(err, "That invite has expired")));
  }, [pendingLobby, identity, clearPendingLobby, zonto.player, router]);

  const loaded = cosmetics.status === "ready";
  const look = cosmetics.savedLook ?? defaultLook(0);
  // The date is only read once we're running on the player's device.
  const giftWaiting = loaded && dailyReady(cosmetics.daily, localDay());
  const questsWaiting = loaded ? questsFor(cosmetics.quests, localDay()).filter((q) => !q.claimed && q.progress >= q.goal).length : 0;

  return (
    <main className="relative isolate mx-auto h-dvh min-h-[34rem] w-full max-w-md overflow-hidden min-[30rem]:max-w-none">
      {/* The stage is part of the artwork, so everything on it is placed relative to the picture's height. */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0f1f55_40%,#123a4c_62%,#0b1238_80%)]">
        <div className="absolute inset-x-0 top-[-24%] mx-auto h-full bg-cover bg-center [mask-image:linear-gradient(#000_84%,transparent)] min-[30rem]:max-w-[60vh] min-[30rem]:[mask-composite:intersect] min-[30rem]:[mask-image:linear-gradient(#000_84%,transparent),linear-gradient(90deg,transparent,#000_18%,#000_82%,transparent)]" style={{ backgroundImage: "url(/art/home.webp)" }} />
      </div>

      <div className="relative mx-auto h-full max-w-md">
        <header className="safe-top flex items-center gap-2 px-3">
          <button onClick={() => setPanel("profile")} aria-label="Your profile" className="flex min-w-0 items-center gap-2 pr-2">
            <LevelBadge xp={cosmetics.xp} />
            <span className="truncate font-bold [text-shadow:0_1px_4px_#000]">{identity?.name ?? ""}</span>
          </button>
          <span className="flex-1" />
          <button onClick={() => setShop("shape")} aria-label={`${cosmetics.coins} coins. Open the shop`} className="plate flex h-11 items-center gap-1.5 rounded-2xl pl-2.5 pr-3 text-lg font-bold tabular-nums">
            <Coin className="size-6" />
            {cosmetics.coins}
          </button>
          <button onClick={() => setPanel("settings")} aria-label="Settings" className="icon-btn">
            <Icon name="gear" />
          </button>
        </header>

        <div className="absolute inset-x-0 top-[13%] flex flex-col items-center">
          <Logo wordmark />
          <p className="plate mt-3 rounded-full [@media(max-height:700px)]:hidden px-4 py-1 text-center text-[0.95rem] font-semibold">Call it. Win it. Don&apos;t get blobbed.</p>
        </div>

        {/* Your blob, on its stage. Poke it. */}
        <div className="absolute inset-x-0 bottom-[42.5%] flex justify-center">
          <span aria-hidden className="absolute -bottom-1.5 h-5 w-32 rounded-[50%] bg-black/35 blur-[3px]" />
          <button
            aria-label="Your blob"
            onClick={() => {
              setPokes((n) => n + 1);
              play("trickLost", { rate: 1.1 + Math.random() * 0.5, volume: 1.4 });
              vibrate(12);
            }}
            className="relative"
          >
            <div key={pokes} className={pokes ? "anim-squish" : ""}>
              <Avatar look={look} size="hero" mood={pokes % 5 === 4 ? "happy" : undefined} className="anim-jiggle max-h-[19dvh] max-w-[19dvh] [font-size:min(10rem,19dvh)]!" />
            </div>
          </button>
          <button onClick={() => setPanel("blob")} aria-label="Change your blob" className="icon-btn !absolute bottom-0 left-1/2 ml-[4.2rem] !rounded-full">
            <Icon name="brush" />
          </button>
        </div>

        <nav aria-label="More" className="absolute inset-x-3 top-[33%] flex justify-between">
          <div className="space-y-3">
            <SideButton label="Gift" icon="gift" badge={giftWaiting ? "!" : null} onClick={() => setPanel("daily")} />
            <SideButton label="Quests" icon="quest" badge={questsWaiting || null} onClick={() => setPanel("quests")} />
          </div>
          <div className="space-y-3">
            <SideButton label="Shop" icon="shop" onClick={() => setShop("shape")} />
            <SideButton label="Ranks" icon="ranks" onClick={() => setPanel("ranks")} />
          </div>
        </nav>

        <div className="safe-bottom absolute inset-x-0 bottom-0 space-y-3 px-5">
          {(error || soloBroken) && (
            <p role="alert" className="rounded-2xl bg-[#3a1233] px-3 py-2 text-center text-sm font-semibold text-[#ffb3bc]">
              {error ?? "Your saved CPU game is damaged and can't be resumed."}{" "}
              {!error && (
                <button onClick={clearSolo} className="min-h-8 text-accent underline underline-offset-4">
                  Clear it
                </button>
              )}
            </p>
          )}
          {resumable && (
            <Link href="/solo" className="btn btn-primary !min-h-16 w-full !rounded-3xl !text-xl">
              <Icon name="play" /> Resume game · round {resumable.room.roundNumber}
            </Link>
          )}
          <button className={`btn w-full !rounded-3xl ${resumable ? "btn-ghost" : "btn-primary !min-h-[4.5rem] !text-2xl"}`} disabled={!identity} onClick={() => setPanel("solo")}>
            {!resumable && <Icon name="play" className="size-7" />} Play vs CPU
          </button>
          <div className="flex gap-3">
            <button className="btn btn-second flex-1" disabled={!identity} onClick={() => setPanel("friends")}>
              <Icon name="friends" /> Play with friends
            </button>
            <button className="btn btn-ghost !px-4" onClick={() => setPanel("rules")} aria-label="How to play">
              <Icon name="help" />
            </button>
          </div>
        </div>
      </div>

      <ProfileSheet open={panel === "profile"} onClose={close} onDesign={() => setPanel("blob")} onAchievements={() => setPanel("achievements")} />
      <DailySheet open={panel === "daily"} onClose={close} />
      <QuestsSheet open={panel === "quests"} onClose={close} />
      <LeaderboardsSheet open={panel === "ranks"} onClose={close} />
      <ZontoAchievementsModal client={zonto.client} open={panel === "achievements"} onClose={close} />
      <BlobSheet open={panel === "blob"} look={look} onChange={cosmetics.rememberLook} onClose={close} onShop={setShop} />
      {shop && <StoreSheet open onClose={() => setShop(null)} look={look} onWear={cosmetics.rememberLook} initialSlot={shop} />}
      {panel === "solo" && identity && <SoloSetup open onClose={close} playerName={identity.name} look={look} />}
      {panel === "friends" && <FriendsSheet onClose={close} />}
      <SettingsSheet open={panel === "settings"} onClose={close}>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {APP === "web" && (
            <Link href="/board" className="btn btn-ghost !min-h-12 text-sm">
              <Icon name="tv" className="size-5" /> The Board
            </Link>
          )}
          <Link href="/privacy" className="btn btn-ghost !min-h-12 text-sm">
            <Icon name="lock" className="size-5" /> Privacy
          </Link>
        </div>
      </SettingsSheet>
      <Sheet open={panel === "rules"} title="How to play" onClose={close}>
        <Rules />
      </Sheet>
    </main>
  );
}

function SideButton({ label, icon, badge = null, onClick }: { label: string; icon: IconName; badge?: string | number | null; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={badge ? `${label}, ready to collect` : label} className="relative flex w-15 flex-col items-center gap-1">
      <span className={`icon-btn !size-14 !rounded-[1.25rem] ${badge ? "anim-bob" : ""}`}>
        <Icon name={icon} className="size-7" />
        {badge && <span className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full border-2 border-white bg-[#e8375f] text-xs font-bold">{badge}</span>}
      </span>
      <span aria-hidden className="text-sm font-bold [text-shadow:0_1px_4px_#000,0_0_2px_#000]">{label}</span>
    </button>
  );
}

/** Start a table for friends, or join theirs. */
function FriendsSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const identity = useIdentity();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const going = useRef(false);

  async function go(kind: "create" | "join") {
    if (!identity || going.current) return;
    going.current = true;
    setBusy(kind);
    setError(null);
    try {
      const res = kind === "create" ? await createRoom(identity.id, identity.name) : await joinRoom(code, identity.id, identity.name);
      router.push(roomPath(res.code));
    } catch (err) {
      setError(problem(err, "No game found with that code"));
      going.current = false;
      setBusy(null);
    }
  }

  return (
    <Sheet open title="Play with friends" onClose={onClose}>
      <div className="space-y-5 pb-2">
        <NameField />
        <button className="btn btn-primary w-full" disabled={!identity || busy !== null} onClick={() => go("create")}>
          {busy === "create" ? "Creating…" : "Create a game"}
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void go("join");
          }}
        >
          <span className="mb-1.5 block text-sm font-bold text-muted">Got a code from a friend?</span>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))}
              placeholder="CODE"
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Room code"
              className="h-13 min-w-0 flex-1 rounded-2xl border border-line bg-black/30 px-4 text-center text-xl font-bold uppercase tracking-[0.4em] outline-none placeholder:text-white/50 focus:border-accent"
            />
            <button type="submit" className="btn btn-second !min-h-13" disabled={!identity || code.length !== 4 || busy !== null}>
              {busy === "join" ? "…" : "Join"}
            </button>
          </div>
        </form>
        {error && (
          <p role="alert" className="rounded-xl bg-bad/15 px-3 py-2 text-center text-sm font-semibold text-bad">
            {error}
          </p>
        )}
        <p className="text-center text-sm text-muted">2 to 8 players, each on their own phone. You can fill empty seats with CPU players.</p>
      </div>
    </Sheet>
  );
}
