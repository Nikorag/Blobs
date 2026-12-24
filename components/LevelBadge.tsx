import { levelOf } from "@/lib/progress/progress";

/** The player's level in a ring that fills as they earn experience. */
export function LevelBadge({ xp, className = "size-11" }: { xp: number; className?: string }) {
  const { level, into, need } = levelOf(xp);
  const around = 2 * Math.PI * 17;
  return (
    <span className={`relative grid shrink-0 place-items-center ${className}`} role="img" aria-label={`Level ${level}`}>
      <svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
        <circle cx="20" cy="20" r="17" fill="#1a1f58" stroke="rgb(255 255 255 / 0.18)" strokeWidth="4.5" />
        <circle cx="20" cy="20" r="17" fill="none" stroke="var(--accent)" strokeWidth="4.5" strokeLinecap="round" strokeDasharray={`${(into / need) * around} ${around}`} className="transition-[stroke-dasharray] duration-1000" />
      </svg>
      <span aria-hidden className="relative font-bold tabular-nums">{level}</span>
    </span>
  );
}

export function XpBar({ xp }: { xp: number }) {
  const { level, into, need } = levelOf(xp);
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm font-semibold">
        <span>Level {level}</span>
        <span className="tabular-nums text-muted">{into} / {need} XP</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-black/35">
        <div className="h-full origin-left rounded-full bg-accent transition-transform duration-1000 ease-out" style={{ transform: `scaleX(${into / need})` }} />
      </div>
    </div>
  );
}
