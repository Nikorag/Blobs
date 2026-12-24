"use client";

import { useState } from "react";
import { play } from "@/lib/client/audio";
import { centreOf, sparkle } from "@/lib/client/fx";
import { CARD_STYLES, type Slot, TABLES, type TableTheme, SLOTS, SLOT_LABEL, price } from "@/lib/cosmetics/catalog";
import { EYES, HATS, type Look, MOUTHS, SHAPES, SKINS, defaultLook } from "@/lib/game/look";
import { Avatar } from "./Avatar";
import { useCosmetics } from "./CosmeticsProvider";
import { Coin } from "./Icon";
import { PlayingCard } from "./PlayingCard";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  onClose: () => void;
  /** The blob to dress up in the previews. */
  look?: Look;
  /** Put on something the player owns. */
  onWear?: (look: Look) => void;
  initialSlot?: Slot;
}

const IDS: Record<Slot, readonly string[]> = {
  shape: SHAPES,
  eyes: EYES,
  mouth: MOUTHS,
  skin: SKINS,
  hat: HATS,
  cards: CARD_STYLES,
  table: TABLES,
};

const label = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

export function StoreSheet({ open, onClose, look = defaultLook(0), onWear, initialSlot = "shape" }: Props) {
  const cosmetics = useCosmetics();
  const [slot, setSlot] = useState<Slot>(initialSlot);

  return (
    <Sheet open={open} title="Shop" onClose={onClose}>
      <div className="flex min-h-0 flex-col gap-3 pb-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted">Earn coins from games, quests and daily gifts.</span>
          <span className="plate flex items-center gap-1.5 rounded-full px-3 py-1 font-bold tabular-nums" role="status" aria-label={`${cosmetics.coins} coins`}>
            <Coin /> {cosmetics.coins}
          </span>
        </div>
        <div role="tablist" className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5">
          {SLOTS.map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={slot === s}
              onClick={() => setSlot(s)}
              className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-bold ${slot === s ? "bg-accent text-accent-ink" : "bg-surface2"}`}
            >
              {SLOT_LABEL[s]}
            </button>
          ))}
        </div>
        <ul className={`grid gap-2 ${slot === "table" ? "grid-cols-2" : "grid-cols-3"}`}>
          {IDS[slot].map((id) => (
            <Item key={id} slot={slot} id={id} look={look} onWear={onWear} />
          ))}
        </ul>
      </div>
    </Sheet>
  );
}

function Item({ slot, id, look, onWear }: { slot: Slot; id: string; look: Look; onWear?: (look: Look) => void }) {
  const cosmetics = useCosmetics();
  const cost = price(slot, id);
  const owned = cosmetics.isOwned(slot, id);
  const inUse = slot === "cards" ? cosmetics.cards === id : slot === "table" ? cosmetics.table === id : look[slot] === id;
  const short = cost - cosmetics.coins;

  function use() {
    if (slot === "cards") cosmetics.equipCards(id as (typeof CARD_STYLES)[number]);
    else if (slot === "table") cosmetics.equipTable(id as TableTheme);
    else if (onWear) onWear({ ...look, [slot]: id });
  }

  return (
    <li className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 bg-black/25 p-2.5 ${inUse ? "border-accent" : "border-transparent"}`}>
      {slot === "table" ? (
        <div data-table={id} className="grid h-28 w-full place-items-center overflow-hidden rounded-xl bg-cover bg-center" style={{ backgroundImage: `url(/art/table-${id}.webp)` }}>
          <div className="felt h-14 w-24 scale-75 rounded-3xl" />
        </div>
      ) : (
        <div className="grid h-20 place-items-center">
          {slot === "cards" ? (
            <PlayingCard card={{ rank: 13, suit: "h" }} size="sm" styleId={id as (typeof CARD_STYLES)[number]} />
          ) : (
            <Avatar look={{ ...look, [slot]: id }} size="lg" className={slot === "hat" ? "mt-3 !size-13 ![font-size:3.25rem]" : ""} />
          )}
        </div>
      )}
      <span className="text-sm font-bold">{label(id)}</span>
      {owned ? (
        <button disabled={inUse} onClick={use} className={`min-h-9 w-full rounded-full px-2 text-sm font-bold ${inUse ? "text-accent" : "bg-surface2"}`}>
          {inUse ? "Using" : "Use"}
        </button>
      ) : (
        <button
          disabled={short > 0}
          onClick={(e) => {
            if (!cosmetics.buy(slot, id)) return;
            const at = centreOf(e.currentTarget.closest("li"));
            sparkle(at.x, at.y, "#ffd75a", 24);
            play("unlock");
            use();
          }}
          aria-label={short > 0 ? `${label(id)}, ${cost} coins, ${short} more needed` : `Buy ${label(id)} for ${cost} coins`}
          className="flex min-h-9 w-full items-center justify-center gap-1 rounded-full bg-accent px-2 text-sm font-bold text-accent-ink disabled:bg-black/30 disabled:text-muted"
        >
          <Coin className="size-4" /> {cost}
        </button>
      )}
    </li>
  );
}
