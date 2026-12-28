import { describe, expect, it, vi } from "vitest";
import { type DesktopEnv, isDesktopEnv, pickNext } from "@/lib/padkit/padkit";
import { boardTables, forgetTable, parseTables, rememberTable, tableFor } from "./boardTables";
import { desktopRoute } from "./desktopRoute";
import { GATE_SCRIPT } from "./gateScript";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
const PC: DesktopEnv = { ua: MAC, touchPoints: 0, width: 1920, height: 1080, finePointer: true, hover: true, nativeApp: false };

/** Runs the <head> script as a browser with these properties would. */
function runGate(e: DesktopEnv): boolean {
  const dataset: Record<string, string> = {};
  const matchMedia = (q: string) => ({ matches: q === "(pointer: fine)" ? e.finePointer : q === "(hover: hover)" ? e.hover : false });
  new Function("navigator", "innerWidth", "innerHeight", "window", "matchMedia", "document", GATE_SCRIPT)(
    { userAgent: e.ua, maxTouchPoints: e.touchPoints }, e.width, e.height, { Capacitor: { isNativePlatform: () => e.nativeApp } }, matchMedia, { documentElement: { dataset } },
  );
  return "desktop" in dataset;
}

describe("the script that marks desktop screens before the first paint", () => {
  const uas = [
    MAC,
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    "Mozilla/5.0 (X11; Linux x86_64)",
    "Mozilla/5.0 (Web0S; Linux/SmartTV)",
    "Mozilla/5.0 (Linux; Android 9; AFTMM)",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One)",
    "Mozilla/5.0 (Linux; Android 14; SM-X910)",
    "Mozilla/5.0 (Linux; Android 14; BRAVIA 4K)",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148",
    "Mozilla/5.0 (iPad; CPU OS 12_0 like Mac OS X)",
    "",
  ];
  const sizes = [[1920, 1080], [3840, 2160], [960, 540], [959, 540], [960, 539], [1000, 1400], [1000, 1000], [390, 844]];

  it("agrees with padkit everywhere", () => {
    let desktops = 0;
    for (const ua of uas) for (const [width, height] of sizes) for (const touchPoints of [0, 1, 5]) for (const finePointer of [true, false]) for (const hover of [true, false]) for (const nativeApp of [true, false]) {
      const env: DesktopEnv = { ua, width, height, touchPoints, finePointer, hover, nativeApp };
      expect(runGate(env), JSON.stringify(env)).toBe(isDesktopEnv(env));
      if (isDesktopEnv(env)) desktops++;
    }
    expect(desktops).toBeGreaterThan(50);
  });

  it("does nothing, quietly, in a browser it doesn't understand", () => {
    expect(() => new Function("navigator", GATE_SCRIPT)(undefined)).not.toThrow();
    expect(runGate(PC)).toBe(true);
  });
});

describe("desktopRoute", () => {
  it.each([
    ["/", null, { screen: "home" }],
    ["/solo", null, { screen: "home" }],
    ["/board", null, { screen: "home" }],
    ["/room", null, { screen: "home" }],
    ["/room/", "abcd", { screen: "board", code: "ABCD" }],
    ["/room/ABCD", null, { screen: "board", code: "ABCD" }],
    ["/room/abcd/", null, { screen: "board", code: "ABCD" }],
    ["/board/ABCD", null, { screen: "board", code: "ABCD" }],
    ["/board/AB", null, { screen: "home" }],
    ["/", "ABCD", { screen: "home" }], // an OAuth code, not a table's
    ["/privacy", null, { screen: "page" }],
    ["/no-such-page", null, { screen: "home" }],
  ])("%s?code=%s", (path, query, want) => expect(desktopRoute(path, query)).toEqual(want));
});

describe("the tables a board remembers", () => {
  const T = { code: "ABCD", secret: "s".repeat(48), hostId: "p_1", createdAt: 1000 };
  it("drops anything damaged or expired", () => {
    expect(parseTables(null, 0)).toEqual([]);
    expect(parseTables("{oops", 0)).toEqual([]);
    expect(parseTables('{"code":"ABCD"}', 0)).toEqual([]);
    expect(parseTables(JSON.stringify([T, null, { code: "EFGH" }]), 2000)).toEqual([T]);
    expect(parseTables(JSON.stringify([T]), 1000 + 25 * 60 * 60 * 1000)).toEqual([]);
  });
  it("keeps the newest first, and works with storage blocked", () => {
    vi.stubGlobal("localStorage", undefined);
    rememberTable(T);
    rememberTable({ ...T, code: "EFGH" });
    expect(boardTables().map((t) => t.code)).toEqual(["EFGH", "ABCD"]);
    forgetTable("EFGH");
    expect(tableFor("EFGH")).toBeNull();
    expect(tableFor("ABCD")).toEqual(T);
    vi.unstubAllGlobals();
  });
});

// The board menu: a wide button, two rows of two, then another wide one.
describe("moving round the board menu", () => {
  const box = (left: number, top: number, width: number) => ({ left, top, width, height: 80 });
  const MENU = { back: box(597, 334, 726), settings: box(597, 443, 353), rules: box(970, 443, 353), fresh: box(597, 543, 353), end: box(970, 543, 353), leave: box(597, 642, 726) };
  const names = Object.keys(MENU) as (keyof typeof MENU)[];
  it.each([
    ["settings", "right", "rules"],
    ["fresh", "right", "end"],
    ["end", "left", "fresh"],
    ["back", "down", "settings"],
    ["fresh", "down", "leave"],
    ["end", "down", "leave"],
    ["leave", "up", "fresh"],
  ] as const)("from %s, %s goes to %s", (from, dir, to) => {
    expect(names[pickNext(MENU[from], Object.values(MENU), dir)]).toBe(to);
  });
});
