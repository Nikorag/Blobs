import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { EXIT_HOME, EXIT_WAIT_MS, exitGame } from "./exitGame";

const close = vi.fn();
const assign = vi.fn();

function open(launcher?: unknown) {
  vi.stubGlobal("window", { ZontoLauncher: launcher, close, setTimeout, location: { assign } });
}

beforeEach(() => {
  vi.useFakeTimers();
  close.mockClear();
  assign.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("asks the launcher, and leaves the rest to it", () => {
  const exit = vi.fn();
  open({ exit });
  exitGame();
  vi.advanceTimersByTime(EXIT_WAIT_MS * 5);
  expect(exit).toHaveBeenCalledOnce();
  expect(close).not.toHaveBeenCalled();
  expect(assign).not.toHaveBeenCalled();
});

test("closes the window when there is no launcher, or an older one", () => {
  for (const launcher of [undefined, { notify() {} }]) {
    close.mockClear();
    open(launcher);
    exitGame();
    expect(close).toHaveBeenCalledOnce();
    expect(assign).not.toHaveBeenCalled();
  }
});

test("a tab that will not close goes to the website", () => {
  open();
  exitGame();
  vi.advanceTimersByTime(EXIT_WAIT_MS - 1);
  expect(assign).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(assign).toHaveBeenCalledExactlyOnceWith(EXIT_HOME);
});

test("a launcher that fails still lets the player out", () => {
  open({
    exit() {
      throw new Error("gone");
    },
  });
  exitGame();
  expect(close).toHaveBeenCalledOnce();
});
