import { scoreFor } from "@/lib/game/engine";
import type { RoomView } from "@/lib/game/types";
import { Avatar } from "./Avatar";

const HEAD = "text-center text-3xl font-bold uppercase tracking-wider text-muted";

/** The scores for a big screen: one large row per player, best first, readable from a sofa. */
export function BoardResults({ view }: { view: RoomView }) {
  const final = view.phase === "End";
  const round = view.history[view.history.length - 1];
  const ranked = [...view.players].sort((a, b) => b.total - a.total);
  const place = (total: number) => ranked.findIndex((p) => p.total === total) + 1;
  const columns = final ? `5rem minmax(0,1fr) repeat(${view.history.length}, 7rem) 11rem` : "5rem minmax(0,1fr) 13rem 13rem 18rem 13rem";

  return (
    <div role="table" aria-label={final ? "Final scores" : "Round scores"} className="flex min-h-0 flex-1 flex-col gap-3">
      <div role="row" className="grid items-end gap-x-3 px-6" style={{ gridTemplateColumns: columns }}>
        <span role="columnheader" className="col-span-2 text-3xl font-bold uppercase tracking-wider text-muted">Player</span>
        {final
          ? view.history.map((r, i) => <span role="columnheader" key={i} className={HEAD} aria-label={`Round ${i + 1}`}>R{i + 1}</span>)
          : ["Called", "Won", "Score"].map((h) => <span role="columnheader" key={h} className={HEAD}>{h}</span>)}
        <span role="columnheader" className={`${HEAD} !text-accent`}>Total</span>
      </div>
      {ranked.map((p) => {
        const score = round ? scoreFor(round, p.id) : 0;
        const first = place(p.total) === 1;
        return (
          <div
            role="row"
            key={p.id}
            className={`glass grid max-h-32 min-h-0 flex-1 items-center gap-x-3 rounded-3xl px-6 ${final && first ? "!border-4 !border-accent" : ""}`}
            style={{ gridTemplateColumns: columns }}
          >
            <span role="cell" className={`text-5xl font-bold ${first ? "text-accent" : "text-muted"}`}>{place(p.total)}</span>
            <span role="cell" className="flex min-w-0 items-center gap-5">
              <Avatar look={p.look} size="lg" mood={final ? (first ? "happy" : undefined) : score < 0 ? "sad" : "happy"} />
              <span className="truncate text-5xl font-bold leading-tight">{p.name}</span>
            </span>
            {final ? (
              view.history.map((r, i) => {
                const s = scoreFor(r, p.id);
                return <span role="cell" key={i} className={`text-center text-5xl font-bold tabular-nums ${s < 0 ? "text-bad" : "text-good"}`}>{s < 0 ? "−1" : s}</span>;
              })
            ) : (
              <>
                <span role="cell" className="text-center text-6xl font-bold tabular-nums">{round?.calls[p.id]}</span>
                <span role="cell" className="text-center text-6xl font-bold tabular-nums">{round?.tricks[p.id]}</span>
                <span role="cell" className={`mx-auto min-w-40 rounded-full px-6 py-1 text-center text-5xl font-bold tabular-nums ${score < 0 ? "bg-bad/20 text-bad" : "bg-good/20 text-good"}`}>
                  {score < 0 ? "Blob −1" : `+${score}`}
                </span>
              </>
            )}
            <span role="cell" className="text-center text-7xl font-bold leading-none tabular-nums">{p.total}</span>
          </div>
        );
      })}
    </div>
  );
}
