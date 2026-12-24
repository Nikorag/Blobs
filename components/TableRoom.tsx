"use client";

import { useCosmetics } from "./CosmeticsProvider";

/** The room behind the table, in the player's chosen theme. Also recolours any `.felt` inside it. */
export function TableRoom({ children }: { children: React.ReactNode }) {
  const { table } = useCosmetics();
  return (
    <div data-table={table} className="relative isolate">
      <div aria-hidden className="fixed inset-0 -z-10 bg-bg bg-cover bg-center" style={{ backgroundImage: `url(/art/table-${table}.webp)` }}>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(8_10_36/0.72),rgb(8_10_36/0.25)_30%,rgb(8_10_36/0.35)_65%,rgb(8_10_36/0.78))]" />
      </div>
      {children}
    </div>
  );
}
