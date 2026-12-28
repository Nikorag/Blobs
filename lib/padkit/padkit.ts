/**
 * padkit: controller input for desktop and TV screens. One file, no dependencies, the same copy in every Zonto game.
 *
 *  - isDesktop() decides whether desktop presentation applies. A connected controller is never evidence of a desktop.
 *  - PadManager polls the Gamepad API once per frame and turns it into presses, repeats and stick values.
 *  - FocusNav drives ordinary DOM focus from the d-pad or left stick, and presses, adjusts and closes things.
 *  - glyph() names a button for whichever controller is in use.
 *
 * Nothing here runs until start() is called, and callers only do that when isDesktop() is true.
 */

// ---------------------------------------------------------------- desktop gate

export interface DesktopEnv {
  ua: string;
  touchPoints: number;
  width: number;
  height: number;
  finePointer: boolean;
  hover: boolean;
  nativeApp: boolean;
}

export const MIN_DESKTOP_WIDTH = 960;
export const MIN_DESKTOP_HEIGHT = 540;

const TV_UA = /\b(SMART-?TV|SmartTV|GoogleTV|Android ?TV|AppleTV|HbbTV|NetCast|Web0S|BRAVIA|AFT[A-Z0-9]+|CrKey|Xbox|PlayStation)\b/i;
const HANDHELD_UA = /\b(Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|Opera Mini|IEMobile)\b/i;

export function isDesktopEnv(e: DesktopEnv): boolean {
  if (e.width < MIN_DESKTOP_WIDTH || e.height < MIN_DESKTOP_HEIGHT || e.width <= e.height) return false;
  if (e.nativeApp) return false;
  if (TV_UA.test(e.ua)) return true;
  if (HANDHELD_UA.test(e.ua)) return false;
  // iPadOS calls itself a Mac. No Mac has a touchscreen.
  if (/Macintosh/i.test(e.ua) && e.touchPoints > 1) return false;
  return e.finePointer && e.hover;
}

export function readDesktopEnv(): DesktopEnv {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  const mq = (q: string) => window.matchMedia?.(q).matches ?? false;
  return {
    ua: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints ?? 0,
    width: window.innerWidth,
    height: window.innerHeight,
    finePointer: mq('(pointer: fine)'),
    hover: mq('(hover: hover)'),
    nativeApp: cap?.isNativePlatform?.() ?? false,
  };
}

export const isDesktop = (): boolean => typeof window !== 'undefined' && isDesktopEnv(readDesktopEnv());

/** Calls back when the gate changes, for example when a window is made narrow. */
export function watchDesktop(fn: (desktop: boolean) => void): () => void {
  let last = isDesktop();
  const check = () => {
    const now = isDesktop();
    if (now !== last) fn((last = now));
  };
  window.addEventListener('resize', check);
  return () => window.removeEventListener('resize', check);
}

// ---------------------------------------------------------------- buttons, families, glyphs

export const PAD_BUTTONS = [
  'a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right',
] as const;
export type PadButton = (typeof PAD_BUTTONS)[number];
export type PadDirection = 'up' | 'down' | 'left' | 'right';
export type PadFamily = 'xbox' | 'playstation';

export function padFamily(id: string): PadFamily {
  if (/xbox|xinput|\b0?45e\b/i.test(id)) return 'xbox';
  // Chrome writes "Vendor: 054c", Firefox "54c-ce6-...", Safari only the product name.
  if (/\b0?54c\b|dualsense|dualshock|playstation|^wireless controller/i.test(id)) return 'playstation';
  return 'xbox';
}

export interface PadGlyph {
  /** Short text for the button face. */
  label: string;
  /** Spoken name, for aria-label. */
  name: string;
  /** Face-button colour, when the controller has one. */
  color?: string;
}

const XBOX: Record<PadButton, PadGlyph> = {
  a: { label: 'A', name: 'A', color: '#6cc04a' },
  b: { label: 'B', name: 'B', color: '#e5483f' },
  x: { label: 'X', name: 'X', color: '#3f8fe0' },
  y: { label: 'Y', name: 'Y', color: '#f2b91d' },
  lb: { label: 'LB', name: 'Left bumper' },
  rb: { label: 'RB', name: 'Right bumper' },
  lt: { label: 'LT', name: 'Left trigger' },
  rt: { label: 'RT', name: 'Right trigger' },
  view: { label: '⧉', name: 'View' },
  menu: { label: '☰', name: 'Menu' },
  ls: { label: 'LS', name: 'Left stick' },
  rs: { label: 'RS', name: 'Right stick' },
  up: { label: '▲', name: 'D-pad up' },
  down: { label: '▼', name: 'D-pad down' },
  left: { label: '◀', name: 'D-pad left' },
  right: { label: '▶', name: 'D-pad right' },
};

const PLAYSTATION: Record<PadButton, PadGlyph> = {
  ...XBOX,
  a: { label: '✕', name: 'Cross', color: '#7ea6e8' },
  b: { label: '○', name: 'Circle', color: '#ec6a6a' },
  x: { label: '□', name: 'Square', color: '#dd8cc4' },
  y: { label: '△', name: 'Triangle', color: '#4fc4a5' },
  lb: { label: 'L1', name: 'L1' },
  rb: { label: 'R1', name: 'R1' },
  lt: { label: 'L2', name: 'L2' },
  rt: { label: 'R2', name: 'R2' },
  view: { label: 'Create', name: 'Create' },
  menu: { label: 'Options', name: 'Options' },
  ls: { label: 'L3', name: 'Left stick' },
  rs: { label: 'R3', name: 'Right stick' },
};

export const glyph = (button: PadButton, family: PadFamily): PadGlyph =>
  (family === 'playstation' ? PLAYSTATION : XBOX)[button];

// ---------------------------------------------------------------- reading one pad

export const DEAD_ZONE = 0.2;
const TRIGGER_ON = 0.4;
const STICK_ON = 0.55;
const STICK_OFF = 0.35;
const REPEAT_DELAY_MS = 380;
const REPEAT_MS = 130;

/** Radial dead zone, rescaled so the value starts from 0 at the edge of the zone and never exceeds 1. */
export function deadZone(x: number, y: number, zone = DEAD_ZONE): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (!(len > zone)) return { x: 0, y: 0 };
  const scaled = Math.min(1, (len - zone) / (1 - zone)) / len;
  return { x: x * scaled, y: y * scaled };
}

/** Stick to direction. A held direction lets go later than it catches, so a wobbling thumb does not re-trigger. */
export function stickDirection(x: number, y: number, held: PadDirection | null): PadDirection | null {
  const along = { up: -y, down: y, left: -x, right: x };
  if (held && along[held] > STICK_OFF && along[held] >= Math.max(Math.abs(x), Math.abs(y)) * 0.7) return held;
  if (Math.max(Math.abs(x), Math.abs(y)) < STICK_ON) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
}

export interface PadReading {
  buttons: ReadonlySet<PadButton>;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  lt: number;
  rt: number;
}

interface RawPad {
  id: string;
  mapping: string;
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
}

/** Sony pads in browsers that do not remap them: the HID report order. */
const RAW_SONY: readonly PadButton[] = ['x', 'a', 'b', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs'];

/** Hat switches reported as one axis: -1 is up, going clockwise in steps of 2/7; anything above 1 is released. */
export function hatDirections(v: number | undefined): PadDirection[] {
  if (v === undefined || v < -1.05 || v > 1.05) return [];
  const step = Math.round((v + 1) * 3.5);
  const table: PadDirection[][] = [
    ['up'], ['up', 'right'], ['right'], ['right', 'down'], ['down'], ['down', 'left'], ['left'], ['left', 'up'],
  ];
  return table[step] ?? [];
}

/** Null when the device is not usable as a gamepad (wheels, sensors and so on that browsers also list). */
export function readPad(gp: RawPad): PadReading | null {
  const standard = gp.mapping === 'standard';
  if (!standard && (gp.buttons.length < 10 || gp.axes.length < 2)) return null;
  const rawSony = !standard && padFamily(gp.id) === 'playstation';
  const order: readonly PadButton[] = rawSony ? RAW_SONY : PAD_BUTTONS;
  const buttons = new Set<PadButton>();
  let lt = 0;
  let rt = 0;
  order.forEach((name, i) => {
    const b = gp.buttons[i];
    if (!b) return;
    const analogue = name === 'lt' || name === 'rt';
    if (name === 'lt') lt = Math.max(b.value, b.pressed && b.value === 0 ? 1 : 0);
    if (name === 'rt') rt = Math.max(b.value, b.pressed && b.value === 0 ? 1 : 0);
    if (analogue ? b.value > TRIGGER_ON || (b.pressed && b.value === 0) : b.pressed) buttons.add(name);
  });
  // An unmapped hat rests above 1; a real axis resting at 0 must not read as a direction.
  if (!standard && gp.axes.length > 9) for (const d of hatDirections(gp.axes[9])) buttons.add(d);
  const l = deadZone(gp.axes[0] ?? 0, gp.axes[1] ?? 0);
  const r = deadZone(gp.axes[2] ?? 0, gp.axes[rawSony ? 5 : 3] ?? 0);
  return { buttons, lx: l.x, ly: l.y, rx: r.x, ry: r.y, lt, rt };
}

// ---------------------------------------------------------------- manager

export interface PadPress {
  button: PadButton;
  /** True for an auto-repeat of a held direction. */
  repeat: boolean;
  /** True when a direction came from the left stick, not the d-pad. */
  stick: boolean;
}

export interface PadLayer {
  /** Return true to consume the press; otherwise the layer below sees it. */
  onPress?: (p: PadPress) => boolean | void;
  /** Return true to consume the release. Only the layer that consumed the press is told. */
  onRelease?: (button: PadButton) => void;
  /** Every frame while a pad is connected and this is the top layer. dt is in milliseconds. */
  onFrame?: (reading: PadReading, dt: number) => void;
}

export interface PadInfo {
  connected: boolean;
  family: PadFamily;
  id: string;
}

const NO_PAD: PadInfo = { connected: false, family: 'xbox', id: '' };
const DIRECTIONS: readonly PadDirection[] = ['up', 'down', 'left', 'right'];
const NEUTRAL: PadReading = { buttons: new Set(), lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0 };

interface PadMemory {
  buttons: ReadonlySet<PadButton>;
  stick: PadDirection | null;
}

export class PadManager {
  private raf = 0;
  private running = false;
  private lastFrame = 0;
  private activeIndex: number | null = null;
  private memory = new Map<number, PadMemory>();
  private layers: PadLayer[] = [];
  /** Buttons that were down when the context changed. They do nothing until let go. */
  private swallowed = new Set<PadButton>();
  private swallowStick = false;
  private owners = new Map<PadButton, PadLayer>();
  private repeat: { dir: PadDirection; stick: boolean; since: number; last: number } | null = null;
  private info: PadInfo = NO_PAD;
  private infoListeners = new Set<() => void>();
  private disconnectListeners = new Set<() => void>();
  private current: PadReading = NEUTRAL;

  constructor(
    private readonly getPads: () => readonly (Gamepad | null)[] = () => navigator.getGamepads?.() ?? [],
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    window.addEventListener('gamepadconnected', this.onConnection);
    window.addEventListener('gamepaddisconnected', this.onConnection);
    window.addEventListener('blur', this.onBlur);
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('gamepadconnected', this.onConnection);
    window.removeEventListener('gamepaddisconnected', this.onConnection);
    window.removeEventListener('blur', this.onBlur);
    this.releaseAll();
    this.memory.clear();
    this.activeIndex = null;
    this.current = NEUTRAL;
    this.setInfo(NO_PAD);
  }

  /** The controller in use. Stable identity between changes, so it works with useSyncExternalStore. */
  getInfo = (): PadInfo => this.info;

  subscribe = (fn: () => void): (() => void) => {
    this.infoListeners.add(fn);
    return () => void this.infoListeners.delete(fn);
  };

  /** Called when the controller in use goes away, so a game can pause. */
  onDisconnect(fn: () => void): () => void {
    this.disconnectListeners.add(fn);
    return () => void this.disconnectListeners.delete(fn);
  }

  /** Live state with swallowed buttons removed. */
  read(): PadReading {
    return this.current;
  }

  /** Newest layer sees input first. The returned function removes it. Both swallow whatever is held. */
  pushLayer(layer: PadLayer): () => void {
    this.layers.push(layer);
    this.swallowHeld();
    return () => {
      const i = this.layers.indexOf(layer);
      if (i < 0) return;
      this.layers.splice(i, 1);
      for (const [b, owner] of this.owners) if (owner === layer) this.owners.delete(b);
      this.swallowHeld();
    };
  }

  /** Ignore everything held until it is let go. Call it when a screen or dialog changes. */
  swallowHeld(): void {
    const mem = this.activeIndex === null ? undefined : this.memory.get(this.activeIndex);
    for (const b of mem?.buttons ?? []) this.swallowed.add(b);
    if (mem?.stick) this.swallowStick = true;
    this.repeat = null;
  }

  /** One frame. Public so tests can step it without a browser clock. */
  poll(now: number): void {
    const dt = Math.min(100, Math.max(0, now - this.lastFrame));
    this.lastFrame = now;
    const pads: { pad: Gamepad; reading: PadReading }[] = [];
    for (const pad of this.getPads()) {
      if (!pad || !pad.connected) continue;
      const reading = readPad(pad);
      if (reading) pads.push({ pad, reading });
    }
    for (const i of [...this.memory.keys()]) if (!pads.some((p) => p.pad.index === i)) this.memory.delete(i);

    if (this.activeIndex !== null && !pads.some((p) => p.pad.index === this.activeIndex)) {
      this.releaseAll();
      this.activeIndex = null;
      this.current = NEUTRAL;
      if (pads.length === 0) this.setInfo(NO_PAD);
      for (const fn of [...this.disconnectListeners]) fn();
    }
    if (pads.length === 0) return;

    // The controller in use is the last one touched.
    const touched = pads.find(({ pad, reading }) => {
      if (pad.index === this.activeIndex) return false;
      const before = this.memory.get(pad.index);
      if (!before) return false;
      const stickMoved = Math.hypot(reading.lx, reading.ly) > 0.5 && !before.stick;
      return stickMoved || [...reading.buttons].some((b) => !before.buttons.has(b));
    });
    const active = touched ?? pads.find((p) => p.pad.index === this.activeIndex) ?? pads[0]!;
    if (active.pad.index !== this.activeIndex) {
      this.releaseAll();
      this.activeIndex = active.pad.index;
    }
    this.setInfo({ connected: true, family: padFamily(active.pad.id), id: active.pad.id });

    for (const p of pads) {
      if (p === active) continue;
      this.memory.set(p.pad.index, { buttons: p.reading.buttons, stick: stickDirection(p.reading.lx, p.reading.ly, null) });
    }
    this.step(active.pad.index, active.reading, now, dt);
  }

  private step(index: number, reading: PadReading, now: number, dt: number): void {
    const before = this.memory.get(index);
    const stick = stickDirection(reading.lx, reading.ly, before?.stick ?? null);
    this.memory.set(index, { buttons: reading.buttons, stick });

    for (const b of [...this.swallowed]) if (!reading.buttons.has(b)) this.swallowed.delete(b);
    if (this.swallowStick && !stick && Math.hypot(reading.lx, reading.ly) < STICK_OFF) this.swallowStick = false;

    const down = new Set([...reading.buttons].filter((b) => !this.swallowed.has(b)));
    this.current = {
      ...reading,
      buttons: down,
      lx: this.swallowStick ? 0 : reading.lx,
      ly: this.swallowStick ? 0 : reading.ly,
      lt: this.swallowed.has('lt') ? 0 : reading.lt,
      rt: this.swallowed.has('rt') ? 0 : reading.rt,
    };

    for (const b of before?.buttons ?? []) if (!reading.buttons.has(b)) this.release(b);

    // At most one press acts per frame, and it may change the screen; swallowHeld then covers the rest.
    const fresh = PAD_BUTTONS.filter((b) => down.has(b) && !before?.buttons.has(b));
    for (const b of fresh) {
      if (this.swallowed.has(b)) continue;
      if ((DIRECTIONS as readonly string[]).includes(b)) {
        this.repeat = { dir: b as PadDirection, stick: false, since: now, last: now };
      }
      this.press({ button: b, repeat: false, stick: false });
    }
    if (stick && stick !== before?.stick && !this.swallowStick) {
      this.repeat = { dir: stick, stick: true, since: now, last: now };
      this.press({ button: stick, repeat: false, stick: true });
    }

    const r = this.repeat;
    if (r) {
      const held = r.stick ? stick === r.dir && !this.swallowStick : down.has(r.dir) && !this.swallowed.has(r.dir);
      if (!held) this.repeat = null;
      else if (now - r.since >= REPEAT_DELAY_MS && now - r.last >= REPEAT_MS) {
        r.last = now;
        this.press({ button: r.dir, repeat: true, stick: r.stick });
      }
    }
    this.layers[this.layers.length - 1]?.onFrame?.(this.current, dt);
  }

  private press(p: PadPress): void {
    for (const layer of [...this.layers].reverse()) {
      if (layer.onPress?.(p)) {
        if (!p.stick && !p.repeat && this.layers.includes(layer)) this.owners.set(p.button, layer);
        return;
      }
    }
  }

  private release(b: PadButton): void {
    const owner = this.owners.get(b);
    this.owners.delete(b);
    owner?.onRelease?.(b);
  }

  private releaseAll(): void {
    for (const b of [...this.owners.keys()]) this.release(b);
    this.swallowed.clear();
    this.swallowStick = false;
    this.repeat = null;
  }

  private setInfo(next: PadInfo): void {
    const i = this.info;
    if (i.connected === next.connected && i.family === next.family && i.id === next.id) return;
    this.info = next;
    for (const fn of [...this.infoListeners]) fn();
  }

  private onConnection = (): void => this.poll(performance.now());
  /** Browsers stop reporting to an unfocused window, so a held button would otherwise stick. */
  private onBlur = (): void => this.swallowHeld();
  private loop = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    this.poll(now);
  };
}

// ---------------------------------------------------------------- focus navigation

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Index of the best box in a direction, or -1. Straight ahead beats nearer but off to one side. */
export function pickNext(from: Box, boxes: readonly Box[], dir: PadDirection): number {
  const vertical = dir === 'up' || dir === 'down';
  const sign = dir === 'down' || dir === 'right' ? 1 : -1;
  const span = (b: Box) => {
    const [mainStart, mainSize, crossStart, crossSize] = vertical
      ? [b.top, b.height, b.left, b.width]
      : [b.left, b.width, b.top, b.height];
    return { main: mainStart + mainSize / 2, mainStart, mainEnd: mainStart + mainSize, crossStart, crossEnd: crossStart + crossSize, cross: crossStart + crossSize / 2 };
  };
  const f = span(from);
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((box, i) => {
    const b = span(box);
    const ahead = (b.main - f.main) * sign;
    if (ahead <= 1) return;
    const gap = Math.max(0, b.crossStart - f.crossEnd, f.crossStart - b.crossEnd);
    const offCentre = Math.abs(b.cross - f.cross);
    if (gap > ahead * 3) return;
    // A wide button above or below is not "to the right", however near its middle is. Only go there if nothing else is.
    const beside = gap > 0 && b.mainStart < f.mainEnd && b.mainEnd > f.mainStart;
    const score = ahead + gap * 3 + offCentre * 0.15 + (beside ? 1e4 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

export interface FocusNavOptions {
  /** Containers that trap focus while visible. The last match in the document wins. */
  scopes?: string;
  /** What to focus first in a scope. */
  defaults?: string;
  /** What B presses in a scope. The last visible match wins. */
  back?: string;
  /** Called when B finds nothing to press. */
  onBack?: () => void;
  /** Things to skip. */
  ignore?: string;
  /** Called on each move and press, for interface sounds. */
  onFeedback?: (kind: 'move' | 'press' | 'back') => void;
}

const FOCUSABLE = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [tabindex]:not([tabindex="-1"])';
const TEXT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number', '']);

const isTextField = (el: Element): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && TEXT_TYPES.has(el.getAttribute('type') ?? ''));

function visible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const s = getComputedStyle(el);
  return s.visibility !== 'hidden' && s.display !== 'none';
}

/** Sets a value the way typing does, so React and other frameworks notice. */
export function setFieldValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string): void {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
    : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype
    : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * The bottom layer: moves DOM focus. `html[data-input]` says what was used last ("pad", "pointer" or "key"), so a focus
 * ring can be shown for a controller only.
 *
 * Markup hooks, all optional: data-pad-scope, data-pad-default, data-pad-back, data-pad-ignore, and
 * data-pad-key="x|y|lb|rb|menu|view|..." for a control that has its own button.
 */
export class FocusNav {
  private removeLayer: (() => void) | null = null;
  private scopeEl: ParentNode | null = null;
  private lastIn = new WeakMap<object, HTMLElement>();
  private sinceCheck = 0;
  private keyboard: PadKeyboard;

  constructor(private readonly pads: PadManager, private readonly options: FocusNavOptions = {}) {
    this.keyboard = new PadKeyboard(pads);
  }

  start(): void {
    if (this.removeLayer) return;
    this.removeLayer = this.pads.pushLayer({ onPress: (p) => this.onPress(p), onFrame: (r, dt) => this.onFrame(r, dt) });
    window.addEventListener('pointerdown', this.usePointer, true);
    window.addEventListener('pointermove', this.usePointer, true);
    window.addEventListener('keydown', this.useKeys, true);
  }

  stop(): void {
    this.keyboard.close();
    this.removeLayer?.();
    this.removeLayer = null;
    window.removeEventListener('pointerdown', this.usePointer, true);
    window.removeEventListener('pointermove', this.usePointer, true);
    window.removeEventListener('keydown', this.useKeys, true);
    delete document.documentElement.dataset.input;
  }

  scope(): ParentNode {
    const all = document.querySelectorAll(this.options.scopes ?? '[data-pad-scope], [role="dialog"], [aria-modal="true"], dialog[open]');
    for (let i = all.length - 1; i >= 0; i--) {
      const el = all[i]!;
      if (visible(el) && !el.closest('[inert], [aria-hidden="true"]')) return el;
    }
    return document.body;
  }

  candidates(root: ParentNode = this.scope()): HTMLElement[] {
    const ignore = ['[inert]', '[aria-hidden="true"]', '[data-pad-ignore]', this.options.ignore].filter(Boolean).join(', ');
    return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => !el.matches(':disabled') && el.getAttribute('aria-disabled') !== 'true' && !el.closest(ignore) && visible(el),
    );
  }

  /** Puts focus somewhere sensible in the current scope: where it was last time, the marked default, or the first control. */
  focusDefault(): void {
    const root = this.scope();
    const all = this.candidates(root);
    const remembered = this.lastIn.get(root);
    const marked = root.querySelector<HTMLElement>(this.options.defaults ?? '[data-pad-default]');
    const target = remembered && all.includes(remembered) ? remembered : marked && all.includes(marked) ? marked : all[0];
    if (target) this.focus(target, root);
  }

  move(dir: PadDirection): void {
    const root = this.scope();
    const all = this.candidates(root);
    const here = document.activeElement as HTMLElement | null;
    if (!here || !all.includes(here)) return this.focusDefault();
    if ((dir === 'left' || dir === 'right') && this.adjust(here, dir)) return;
    const next = pickNext(here.getBoundingClientRect(), all.map((el) => el.getBoundingClientRect()), dir);
    if (next >= 0) {
      this.focus(all[next]!, root);
      this.options.onFeedback?.('move');
    } else this.scrollBy(here, dir === 'up' ? -120 : dir === 'down' ? 120 : 0);
  }

  private onPress(p: PadPress): boolean {
    this.setInput('pad');
    const { button } = p;
    if (button === 'up' || button === 'down' || button === 'left' || button === 'right') {
      this.move(button);
      return true;
    }
    const root = this.scope();
    if (button === 'a') {
      const el = document.activeElement as HTMLElement | null;
      if (!el || !this.candidates(root).includes(el)) this.focusDefault();
      else if (isTextField(el)) {
        if (!el.readOnly) this.keyboard.open(el);
      } else if (el instanceof HTMLSelectElement) this.adjust(el, 'right');
      else {
        this.options.onFeedback?.('press');
        el.click();
      }
      return true;
    }
    const byKey = this.lastVisible(root, `[data-pad-key~="${button}"]`);
    if (byKey) {
      byKey.click();
      return true;
    }
    if (button === 'b') {
      const back = this.lastVisible(root, this.options.back ?? '[data-pad-back]');
      if (!back && !this.options.onBack) return false;
      this.options.onFeedback?.('back');
      if (back) back.click();
      else this.options.onBack?.();
      return true;
    }
    return false;
  }

  private onFrame(r: PadReading, dt: number): void {
    if (Math.abs(r.ry) > 0.1) {
      this.setInput('pad');
      this.scrollBy(document.activeElement, r.ry * dt * 1.2);
    }
    if ((this.sinceCheck += dt) < 80) return;
    this.sinceCheck = 0;
    const root = this.scope();
    if (root !== this.scopeEl) {
      // A dialog opened or closed: whatever is held belongs to the old one.
      if (this.scopeEl) this.pads.swallowHeld();
      this.scopeEl = root;
    }
    if (document.documentElement.dataset.input !== 'pad') return;
    const here = document.activeElement;
    if (!here || here === document.body || !root.contains(here) || !visible(here)) this.focusDefault();
    else this.lastIn.set(root, here as HTMLElement);
  }

  private focus(el: HTMLElement, root: ParentNode): void {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.lastIn.set(root, el);
  }

  private lastVisible(root: ParentNode, selector: string): HTMLElement | null {
    const all = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((el) => visible(el) && !el.matches(':disabled'));
    return all[all.length - 1] ?? null;
  }

  /** Left and right change sliders and drop-downs, which .click() cannot. */
  private adjust(el: HTMLElement, dir: 'left' | 'right'): boolean {
    const sign = dir === 'right' ? 1 : -1;
    if (el instanceof HTMLInputElement && el.type === 'range') {
      const min = Number(el.min || 0);
      const max = Number(el.max || 100);
      const step = el.step && el.step !== 'any' ? Number(el.step) : (max - min) / 100;
      const jump = Math.max(step, Math.round((max - min) / 20 / step) * step);
      setFieldValue(el, String(Number(Math.min(max, Math.max(min, Number(el.value) + sign * jump)).toFixed(6))));
      return true;
    }
    if (el instanceof HTMLSelectElement) {
      const n = el.options.length;
      for (let k = 1; k <= n; k++) {
        const o = el.options[(el.selectedIndex + sign * k + n * k) % n];
        if (o && !o.disabled) {
          setFieldValue(el, o.value);
          break;
        }
      }
      return true;
    }
    return false;
  }

  private scrollBy(from: Element | null, dy: number): void {
    if (!dy) return;
    const root = this.scope();
    const start = from && root.contains(from) ? from : (root as Element);
    for (let el: Element | null = start; el; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
        el.scrollTop += dy;
        return;
      }
    }
    // Nothing above it scrolls: try inside the scope, for a text panel beside the focused button.
    for (const el of root.querySelectorAll('*')) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
        el.scrollTop += dy;
        return;
      }
    }
  }

  private setInput(kind: 'pad' | 'pointer' | 'key'): void {
    const d = document.documentElement.dataset;
    if (d.input !== kind) d.input = kind;
  }
  private usePointer = (e: Event): void => {
    // Layout shifts under a still mouse fire pointermove with no movement.
    if (e.type === 'pointermove' && !(e as PointerEvent).movementX && !(e as PointerEvent).movementY) return;
    this.setInput('pointer');
  };
  private useKeys = (): void => this.setInput('key');
}

// ---------------------------------------------------------------- on-screen keyboard

const KEY_ROWS = ['1234567890', 'QWERTYUIOP', "ASDFGHJKL'", 'ZXCVBNM-.!'];

const KEYBOARD_CSS = `
.padkit-kb{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;padding:4vh;
background:var(--padkit-kb-scrim,rgba(0,0,0,.55));font:600 clamp(16px,2.4vh,44px)/1.2 var(--padkit-kb-font,inherit)}
.padkit-kb>div{background:var(--padkit-kb-bg,#16181d);color:var(--padkit-kb-fg,#fff);padding:2.4vh;border-radius:var(--padkit-kb-radius,1.4vh);max-width:94vw}
.padkit-kb output{display:block;min-height:1.4em;margin:0 0 1.6vh;padding:.4em .6em;border:2px solid currentColor;border-radius:inherit;font-size:1.3em;overflow:hidden}
.padkit-kb p{display:flex;gap:.8vh;margin:0 0 .8vh;justify-content:center}
.padkit-kb button{all:unset;box-sizing:border-box;min-width:7.4vh;height:6.4vh;padding:0 1.4vh;text-align:center;line-height:6.4vh;border-radius:.8vh;
background:var(--padkit-kb-key,rgba(255,255,255,.13));cursor:pointer}
.padkit-kb button:focus{background:var(--padkit-kb-accent,#fff);color:var(--padkit-kb-accent-fg,#111)}
.padkit-kb button.wide{flex:1}`;

/** Typing with a controller. A types, X deletes, Y is space, Menu or B finishes. */
export class PadKeyboard {
  private root: HTMLElement | null = null;
  private removeLayer: (() => void) | null = null;
  private field: HTMLInputElement | HTMLTextAreaElement | null = null;
  private lower = false;

  constructor(private readonly pads: PadManager) {}

  get isOpen(): boolean {
    return this.root !== null;
  }

  open(field: HTMLInputElement | HTMLTextAreaElement): void {
    this.close();
    this.field = field;
    this.lower = false;
    const root = document.createElement('div');
    root.className = 'padkit-kb';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'On-screen keyboard');
    root.dataset.padScope = '';
    const style = document.createElement('style');
    style.textContent = KEYBOARD_CSS;
    const box = document.createElement('div');
    const out = document.createElement('output');
    box.append(out);
    const numeric = field.inputMode === 'numeric' || (field instanceof HTMLInputElement && field.type === 'number');
    for (const keys of numeric ? ['123', '456', '789', '0'] : KEY_ROWS) {
      const row = document.createElement('p');
      for (const k of keys) row.append(this.key(k, () => this.type(this.lower ? k.toLowerCase() : k), k));
      box.append(row);
    }
    const last = document.createElement('p');
    if (!numeric) {
      last.append(this.key('abc', () => this.flipCase(), undefined, 'case'), this.key('Space', () => this.type(' '), undefined, 'space'));
    }
    last.append(this.key('Delete', () => this.erase(), undefined, 'delete'), this.key('Done', () => this.close(), undefined, 'done'));
    box.append(last);
    root.append(style, box);
    // A native modal dialog makes everything outside it inert.
    (field.closest('dialog[open]') ?? document.body).append(root);
    this.root = root;
    this.removeLayer = this.pads.pushLayer({
      onPress: ({ button }) => {
        if (button === 'x') this.erase();
        else if (button === 'y') this.type(' ');
        else if (button === 'b' || button === 'menu') this.close();
        else return false;
        return true;
      },
    });
    this.render();
    root.querySelector<HTMLElement>(numeric ? '[data-char="5"]' : '[data-char="G"]')?.focus();
  }

  close(): void {
    const field = this.field;
    this.removeLayer?.();
    this.removeLayer = null;
    this.root?.remove();
    this.root = null;
    this.field = null;
    field?.focus({ preventScroll: true });
  }

  private key(label: string, act: () => void, char?: string, role?: string): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (char) b.dataset.char = char;
    if (role) {
      b.className = 'wide';
      b.dataset.key = role;
    }
    b.addEventListener('click', act);
    return b;
  }

  private type(c: string): void {
    const f = this.field;
    if (!f || (f.maxLength >= 0 && f.value.length >= f.maxLength)) return;
    setFieldValue(f, f.value + c);
    this.render();
  }

  private erase(): void {
    const f = this.field;
    if (!f) return;
    setFieldValue(f, f.value.slice(0, -1));
    this.render();
  }

  private flipCase(): void {
    this.lower = !this.lower;
    this.render();
  }

  private render(): void {
    if (!this.root || !this.field) return;
    this.root.querySelector('output')!.textContent = this.field.value || ' ';
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-char]')) {
      b.textContent = this.lower ? b.dataset.char!.toLowerCase() : b.dataset.char!;
    }
    const flip = this.root.querySelector('[data-key="case"]');
    if (flip) flip.textContent = this.lower ? 'ABC' : 'abc';
  }
}
