"use client";

import { useState } from "react";
import { randomName, saveIdentity, useIdentity } from "@/lib/client/identity";
import { Icon } from "./Icon";

/** The player's table name, saved as they type. */
export function NameField() {
  const identity = useIdentity();
  const [typed, setTyped] = useState<string | null>(null);

  function change(name: string) {
    setTyped(name);
    // An empty box is fine while typing; the last real name is kept until there's a new one.
    if (identity && name.trim()) saveIdentity({ ...identity, name: name.trim() });
  }

  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-muted">Your name</span>
      <div className="flex gap-2">
        <input
          value={typed ?? identity?.name ?? ""}
          onChange={(e) => change(e.target.value)}
          onBlur={() => setTyped(null)}
          maxLength={16}
          autoComplete="nickname"
          enterKeyHint="done"
          className="h-13 min-w-0 flex-1 rounded-2xl border border-line bg-black/30 px-4 text-lg font-semibold outline-none focus:border-accent"
        />
        <button type="button" aria-label="Random name" onClick={() => (change(randomName()), setTyped(null))} className="btn btn-ghost !min-h-13 !px-3.5">
          <Icon name="dice" />
        </button>
      </div>
    </label>
  );
}
