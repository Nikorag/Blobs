import type { BrowserContext, Page } from "@playwright/test";

export const PADS = {
  xbox: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
  ps5: "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
};
const BUTTONS = { a: 0, b: 1, menu: 9, up: 12, down: 13, left: 14, right: 15 };

/** A controller plugged in from the start. */
export async function plugIn(context: BrowserContext, kind: keyof typeof PADS = "xbox"): Promise<void> {
  await context.addInitScript((id) => {
    const pad = { id, index: 0, connected: true, mapping: "standard", timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [pad, null, null, null] });
    (window as unknown as { __pad: typeof pad }).__pad = pad;
  }, PADS[kind]);
}

/** Press and let go, a few frames each. */
export async function press(page: Page, button: keyof typeof BUTTONS): Promise<void> {
  await page.evaluate(async (i) => {
    const { __pad } = window as unknown as { __pad: { buttons: { pressed: boolean; value: number }[] } };
    const frames = (n: number) => new Promise<void>((done) => (function next() { if (n-- <= 0) done(); else requestAnimationFrame(next); })());
    for (const down of [true, false]) {
      Object.assign(__pad.buttons[i], { pressed: down, value: down ? 1 : 0 });
      await frames(4);
    }
    await new Promise((r) => setTimeout(r, 120));
  }, BUTTONS[button]);
}
