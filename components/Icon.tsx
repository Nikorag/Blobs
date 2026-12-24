/** One hand-drawn set, so icons look the same on every phone (emoji don't). */
const PATHS = {
  menu: <path d="M5 7h14M5 12h14M5 17h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  trophy: <><path d="M8 4h8v6a4 4 0 0 1-8 0z" fill="currentColor" /><path d="M8 6H4.5c0 3 1.4 5 3.8 5M16 6h3.5c0 3-1.4 5-3.8 5M12 14v4M8.5 20h7" /></>,
  gear: <><path d="M10.3 3.5h3.4l.5 2.4 1.7 1 2.3-.8 1.7 2.9-1.8 1.6v2l1.8 1.6-1.7 2.9-2.3-.8-1.7 1-.5 2.4h-3.4l-.5-2.4-1.7-1-2.3.8-1.7-2.9 1.8-1.6v-2L4.1 9l1.7-2.9 2.3.8 1.7-1z" /><circle cx="12" cy="11.9" r="2.6" /></>,
  gift: <><path d="M4 10h16v3H4zM5.5 13v7h13v-7" /><path d="M12 10v10M12 10C8 10 6.5 8 7.5 6.3 8.8 4.3 11.5 6 12 10zM12 10c4 0 5.5-2 4.5-3.700C15.2 4.3 12.5 6 12 10z" /></>,
  quest: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /></>,
  shop: <><path d="M5 9h14l-1.2 11H6.200z" /><path d="M8.5 11V7.500a3.5 3.5 0 0 1 7 0V11" /></>,
  ranks: <path d="M5 20v-7h4v7M10 20V5h4v15M15 20v-10h4v10M3.5 20h17" />,
  bulb: <><path d="M9 16.500c0-2-3-3.2-3-6.800a6 6 0 0 1 12 0c0 3.6-3 4.8-3 6.800z" /><path d="M9.5 20h5" /></>,
  smile: <><circle cx="12" cy="12" r="8.5" /><path d="M8.3 14c1.7 2.6 5.7 2.6 7.4 0" /><path d="M9 9.500v.2M15 9.500v.2" strokeWidth="2.6" /></>,
  dice: <><rect x="4.5" y="4.5" width="15" height="15" rx="4" /><path d="M9 9v.01M15 15v.01M15 9v.01M9 15v.01" strokeWidth="2.8" /></>,
  lock: <><rect x="5.5" y="11" width="13" height="9" rx="2.5" fill="currentColor" /><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></>,
  clock: <><circle cx="12" cy="13" r="7.5" /><path d="M12 9v4l2.5 1.500M10 3h4" /></>,
  play: <path d="M8 5.500v13l11-6.500z" fill="currentColor" />,
  friends: <><circle cx="9" cy="9" r="3.5" /><path d="M3 19c.6-3.6 3-5 6-5s5.4 1.4 6 5" /><path d="M15.5 5.800a3.3 3.3 0 0 1 0 6.400M17.5 14.500c2 .7 3.2 2 3.5 4.5" /></>,
  home: <path d="M4 11.500L12 5l8 6.500M6.5 10v9.500h11V10" />,
  brush: <><path d="M20 4c-4 1-8 5-9.5 8.500l2 2C16 13 19.5 8.5 20 4z" fill="currentColor" /><path d="M10 13.500c-3 0-3.5 2-3.7 3.7-.1 1.2-1 1.8-2.3 1.8 4 2 8 .8 8-3.5" /></>,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.5 9.500c.3-3.3 5.2-3 5 .1-.1 1.9-2.5 2-2.5 4M12 16.700v.01" /></>,
  check: <path d="M5 12.500l4.5 4.500L19 7.5" />,
  crown: <path d="M4 18V8l4.5 4L12 5.5 15.5 12 20 8v10z" fill="currentColor" />,
  tv: <><rect x="3.5" y="5" width="17" height="11.5" rx="2" /><path d="M9 20h6" /></>,
  minus: <path d="M6 12h12" />,
  plus: <path d="M6 12h12M12 6v12" />,
  exit: <path d="M14 5H6v14h8M10.5 12H20M16.5 8.500L20 12l-3.5 3.5" />,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-6" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      {PATHS[name]}
    </svg>
  );
}

/** The in-game currency. */
export function Coin({ className = "size-5" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- tiny static sprite, nothing to optimise
  return <img aria-hidden alt="" src="/art/coin.webp" className={`inline-block shrink-0 rounded-full shadow-[0_0_0_1.5px_rgb(90_48_0/0.6)] ${className}`} draggable={false} />;
}
