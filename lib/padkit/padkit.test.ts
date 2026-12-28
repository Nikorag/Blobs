import { describe, expect, it } from 'vitest';
import {
  PadManager, deadZone, glyph, hatDirections, isDesktopEnv, padFamily, pickNext, readPad, stickDirection,
  type DesktopEnv, type PadPress,
} from './padkit';

const XBOX_ID = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
const PS5_ID = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';

describe('isDesktopEnv', () => {
  const pc: DesktopEnv = { ua: MAC, touchPoints: 0, width: 1920, height: 1080, finePointer: true, hover: true, nativeApp: false };
  it.each<[string, Partial<DesktopEnv>, boolean]>([
    ['a Mac', {}, true],
    ['4K', { width: 3840, height: 2160 }, true],
    ['a Windows laptop with a touchscreen', { ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', touchPoints: 10 }, true],
    ['a TV with no pointer', { ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV)', finePointer: false, hover: false }, true],
    ['Fire TV', { ua: 'Mozilla/5.0 (Linux; Android 9; AFTMM)', finePointer: false, hover: false }, true],
    ['Xbox', { ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One)', finePointer: false, hover: false }, true],
    ['a narrow window', { width: 700 }, false],
    ['a portrait window', { width: 1000, height: 1400 }, false],
    ['an iPad posing as a Mac, with a trackpad', { touchPoints: 5, width: 1366, height: 1024 }, false],
    ['an Android tablet with a mouse', { ua: 'Mozilla/5.0 (Linux; Android 14; SM-X910)', width: 1480, height: 924 }, false],
    ['an iPhone on its side', { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', width: 956, height: 440, finePointer: false, hover: false }, false],
    ['a tablet asking for the desktop site', { ua: 'Mozilla/5.0 (X11; Linux x86_64)', touchPoints: 5, finePointer: false, hover: false }, false],
    ['the phone app', { nativeApp: true }, false],
  ])('%s', (_n, over, want) => expect(isDesktopEnv({ ...pc, ...over })).toBe(want));
});

describe('padFamily', () => {
  it.each([
    [XBOX_ID, 'xbox'],
    [PS5_ID, 'playstation'],
    ['54c-ce6-DualSense Wireless Controller', 'playstation'],
    ['DualSense Wireless Controller Extended Gamepad', 'playstation'],
    ['Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 'playstation'],
    ['45e-b13-Xbox Wireless Controller', 'xbox'],
    ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'xbox'],
    ['8BitDo Pro 2 (STANDARD GAMEPAD Vendor: 2dc8 Product: 6003)', 'xbox'],
    ['', 'xbox'],
  ])('%s', (id, want) => expect(padFamily(id)).toBe(want));
  it('names buttons for the controller', () => {
    expect(glyph('a', 'xbox').name).toBe('A');
    expect(glyph('a', 'playstation').name).toBe('Cross');
    expect(glyph('menu', 'playstation').name).toBe('Options');
  });
});

describe('sticks', () => {
  it('ignores drift and reaches full scale', () => {
    expect(deadZone(0.1, 0.1)).toEqual({ x: 0, y: 0 });
    expect(deadZone(1, 0).x).toBeCloseTo(1);
    expect(Math.hypot(...Object.values(deadZone(1, 1)))).toBeCloseTo(1);
  });
  it('lets go later than it catches', () => {
    expect(stickDirection(0.45, 0, null)).toBeNull();
    expect(stickDirection(0.45, 0, 'right')).toBe('right');
    expect(stickDirection(0.3, 0, 'right')).toBeNull();
    expect(stickDirection(0.4, 0.9, 'right')).toBe('down');
  });
  it('reads a hat axis', () => {
    expect(hatDirections(-1)).toEqual(['up']);
    expect(hatDirections(1)).toEqual(['left', 'up']);
    expect(hatDirections(1.2857)).toEqual([]);
  });
});

const raw = (id: string, down: number[] = [], axes = [0, 0, 0, 0], mapping = 'standard', index = 0) =>
  ({
    id, index, mapping, connected: true, axes, timestamp: 0,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), touched: false, value: down.includes(i) ? 1 : 0 })),
  }) as unknown as Gamepad;

describe('readPad', () => {
  it('remaps a Sony pad the browser did not', () => {
    expect([...readPad(raw('54c-ce6-DualSense', [1], [0, 0, 0, 0, 0, 0, 0, 0, 0, 1.29], ''))!.buttons]).toEqual(['a']);
  });
  it('rejects things that are not gamepads', () => {
    expect(readPad({ id: 'sensor', mapping: '', buttons: [], axes: [0] })).toBeNull();
  });
});

describe('PadManager', () => {
  function rig() {
    let pads: (Gamepad | null)[] = [];
    let now = 0;
    const m = new PadManager(() => pads);
    const seen: PadPress[] = [];
    m.pushLayer({ onPress: (p) => (seen.push(p), true) });
    const step = (next: (Gamepad | null)[], ms = 16) => {
      pads = next;
      m.poll((now += ms));
    };
    return { m, seen, step, names: () => seen.map((p) => p.button) };
  }

  it('fires once per press however long it is held', () => {
    const r = rig();
    r.step([raw(XBOX_ID)]);
    for (let i = 0; i < 60; i++) r.step([raw(XBOX_ID, [0])]);
    expect(r.names()).toEqual(['a']);
  });

  it('repeats a held direction after a pause', () => {
    const r = rig();
    r.step([raw(XBOX_ID)]);
    r.step([raw(XBOX_ID, [13])]);
    r.step([raw(XBOX_ID, [13])], 300);
    expect(r.seen).toHaveLength(1);
    r.step([raw(XBOX_ID, [13])], 100);
    r.step([raw(XBOX_ID, [13])], 140);
    expect(r.seen.map((p) => p.repeat)).toEqual([false, true, true]);
  });

  it('does not carry a held button into a new layer', () => {
    const r = rig();
    r.step([raw(XBOX_ID)]);
    r.step([raw(XBOX_ID, [0])]);
    const top: string[] = [];
    const pop = r.m.pushLayer({ onPress: (p) => (top.push(p.button), true) });
    r.step([raw(XBOX_ID, [0])]);
    expect(top).toEqual([]);
    expect(r.m.read().buttons.has('a')).toBe(false);
    r.step([raw(XBOX_ID)]);
    r.step([raw(XBOX_ID, [0])]);
    expect(top).toEqual(['a']);
    pop();
    r.step([raw(XBOX_ID, [0])]);
    expect(r.names()).toEqual(['a']);
  });

  it('switches prompts when controllers connect, are used and leave', () => {
    const r = rig();
    let lost = 0;
    r.m.onDisconnect(() => lost++);
    expect(r.m.getInfo()).toMatchObject({ connected: false, family: 'xbox' });
    const x = (d: number[] = []) => raw(XBOX_ID, d, undefined, 'standard', 0);
    const p = (d: number[] = []) => raw(PS5_ID, d, undefined, 'standard', 1);
    r.step([x()]);
    r.step([x(), p()]);
    expect(r.m.getInfo().family).toBe('xbox');
    r.step([x(), p([0])]);
    expect(r.m.getInfo().family).toBe('playstation');
    expect(r.names()).toEqual(['a']);
    r.step([x(), null]);
    expect(lost).toBe(1);
    expect(r.m.getInfo()).toMatchObject({ connected: true, family: 'xbox' });
    r.step([null, null]);
    expect(r.m.getInfo()).toMatchObject({ connected: false, family: 'xbox' });
  });
});

describe('pickNext', () => {
  const box = (left: number, top: number, width = 10, height = 10) => ({ left, top, width, height });
  it('goes the way it is told', () => {
    const all = [box(200, 100), box(0, 100), box(100, 200), box(100, 0)];
    expect((['right', 'left', 'down', 'up'] as const).map((d) => pickNext(box(100, 100), all, d))).toEqual([0, 1, 2, 3]);
  });
  it('prefers straight ahead', () => expect(pickNext(box(100, 100), [box(160, 190), box(100, 260)], 'down')).toBe(1));
  it('stays put at the edge', () => expect(pickNext(box(100, 100), [box(0, 100)], 'right')).toBe(-1));
});
