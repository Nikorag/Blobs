import { devices, expect, test } from "@playwright/test";
import { newPlayer, takeTurn } from "./helpers";

/** Notes every audio file the page starts, by the length of its buffer, and which files it fetched. */
const spy = () => {
  const names = new Map<ArrayBuffer, string>();
  const buffers = new Map<AudioBuffer, string>();
  const started: string[] = [];
  Object.assign(window, { __started: started });
  const realFetch = window.fetch;
  window.fetch = async (...args) => {
    const res = await realFetch(...args);
    const file = /\/audio\/(\w[\w-]*)\.mp3/.exec(String(args[0]))?.[1];
    if (file) {
      const read = res.arrayBuffer.bind(res);
      res.arrayBuffer = async () => {
        const data = await read();
        names.set(data, file);
        return data;
      };
    }
    return res;
  };
  const decode = AudioContext.prototype.decodeAudioData;
  AudioContext.prototype.decodeAudioData = async function (data: ArrayBuffer) {
    const name = names.get(data) ?? "?";
    const buffer = await decode.call(this, data);
    buffers.set(buffer, name);
    return buffer;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.buffer) started.push(buffers.get(this.buffer) ?? "?");
    return start.apply(this, args);
  };
};

test("the board celebrates a won trick and round with its own sounds, never the cough", async ({ browser }) => {
  const { userAgent, isMobile, hasTouch } = devices["Desktop Chrome"];
  const context = await browser.newContext({ userAgent, isMobile, hasTouch, deviceScaleFactor: 1, viewport: { width: 1920, height: 1080 } });
  await context.addInitScript(() => localStorage.setItem("zonto:studio-splash-at", String(Date.now())));
  await context.addInitScript(spy);
  const board = await context.newPage();
  await board.goto("/");
  await board.getByRole("button", { name: "Create a table" }).click(); // also lets sound start
  await expect(board.getByText("Scan with your phone to play")).toBeVisible();

  const phone = await newPlayer(browser, "Winner");
  await phone.page.goto(`/room/${new URL(board.url()).pathname.split("/").pop()}`);
  await phone.page.getByRole("button", { name: "Take a seat" }).click();
  await board.getByRole("button", { name: "easy" }).click();
  await phone.page.getByRole("button", { name: "I'm ready" }).click();
  await board.getByRole("button", { name: "Start game" }).click();

  const started = () => board.evaluate(() => (window as unknown as { __started: string[] }).__started);
  await expect
    .poll(async () => {
      await takeTurn(phone.page).catch(() => null);
      return started();
    }, { timeout: 120_000, intervals: [400] })
    .toEqual(expect.arrayContaining(["boardTrick"]));
  await expect
    .poll(async () => {
      await takeTurn(phone.page).catch(() => null);
      const all = await started();
      return all.includes("boardRound") || all.includes("gameLose");
    }, { timeout: 120_000, intervals: [400] })
    .toBe(true);
  await board.waitForTimeout(1500); // the splat used to follow 0.9 s later
  for (const old of ["blob", "trickWin"]) expect(await started()).not.toContain(old);
  await context.close();
  await phone.context.close();
});
