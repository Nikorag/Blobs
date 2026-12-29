import { type Browser, devices, expect, type Page, test } from "@playwright/test";
import { handSize, newPlayer, takeTurn } from "./helpers";
import { plugIn, press } from "./pad";

const { userAgent, isMobile, hasTouch, deviceScaleFactor } = devices["Desktop Chrome"];
const DESKTOP = { userAgent, isMobile, hasTouch, deviceScaleFactor };

/** A big screen: a mouse, no touch, and optionally a controller. Records any glimpse of the phone's pages. */
async function newDesktop(browser: Browser, pad?: "xbox" | "ps5") {
  const context = await browser.newContext({ ...DESKTOP, viewport: { width: 1920, height: 1080 } });
  await context.addInitScript(() => {
    localStorage.setItem("zonto:studio-splash-at", String(Date.now()));
    const seen: string[] = ((window as unknown as { __seen: string[] }).__seen = []);
    const PLAYER = /Play vs CPU|Take a seat|Finding your table|No game in progress|Which table|Open the Board|Nothing here/;
    (function look() {
      for (const el of document.querySelectorAll("main")) {
        const text = el.textContent?.match(PLAYER);
        if (text && el.checkVisibility({ visibilityProperty: true })) seen.push(text[0]);
      }
      requestAnimationFrame(look);
    })();
  });
  if (pad) await plugIn(context, pad);
  return { context, page: await context.newPage() };
}
const glimpses = (page: Page) => page.evaluate(() => (window as unknown as { __seen: string[] }).__seen);

test("every address on a desktop is the board, without a glimpse of the phone game", async ({ browser }) => {
  const { context, page } = await newDesktop(browser);
  for (const path of ["/", "/solo", "/board", "/room", "/no-such-page"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Create a table" })).toBeVisible();
    await expect(page.getByText("Want to play? Use your phone")).toBeVisible();
    expect(await glimpses(page), path).toEqual([]);
  }
  for (const path of ["/room/ZZZZ", "/room?code=ZZZZ", "/board/ZZZZ"]) {
    await page.goto(path);
    await expect(page.getByText("No table called ZZZZ")).toBeVisible();
    expect(await glimpses(page), path).toEqual([]);
  }
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
  await context.close();
});

test("the front page can be left with a controller", async ({ browser }) => {
  const { context, page } = await newDesktop(browser, "xbox");
  await context.addInitScript(() => Object.assign(window, { exits: 0, ZontoLauncher: { exit: () => (window as unknown as { exits: number }).exits++ } }));
  await page.goto("/");
  const exit = page.getByRole("button", { name: "Exit", exact: true });
  await expect(exit).toBeVisible();
  const focused = () => exit.evaluate((b) => b === document.activeElement);
  for (let i = 0; i < 5; i++) await press(page, "down");
  for (let i = 0; i < 4 && !(await focused()); i++) await press(page, "right");
  await expect(exit).toBeFocused();
  await press(page, "a");
  expect(await page.evaluate(() => (window as unknown as { exits: number }).exits)).toBe(1);
  await context.close();
});

test("a controller runs the table while a phone plays at it", async ({ browser }) => {
  const board = await newDesktop(browser, "ps5");
  const phone = await newPlayer(browser, "Annabel");
  const { page } = board;
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Create a table" })).toBeVisible();
  await press(page, "down");
  await expect(page.locator("[data-glyph='Cross']").first()).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect(page.getByRole("button", { name: "Create a table" })).toBeFocused();
  await press(page, "a");
  await expect(page.getByText("Scan with your phone to play")).toBeVisible();
  const code = new URL(page.url()).pathname.split("/").pop()!;

  // Joining from the phone is exactly what it always was.
  await phone.page.goto(`/room/${code}`);
  await phone.page.getByRole("button", { name: "Take a seat" }).click();
  await expect(phone.page.getByText("Tap ready when you're set.").or(phone.page.getByText("Waiting for friends to join…"))).toBeVisible();
  await expect(phone.page.getByRole("button", { name: "Start game" })).toHaveCount(0);
  await expect(page.getByText("Annabel", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "easy" }).focus();
  await press(page, "a");
  await expect(page.getByText("CPU · easy")).toBeVisible();
  await phone.page.getByRole("button", { name: "I'm ready" }).click();
  await expect(page.getByRole("button", { name: "Start game" })).toBeEnabled();
  await page.getByRole("button", { name: "Start game" }).focus();
  await press(page, "a");
  await expect.poll(() => handSize(phone.page)).toBe(7);
  await expect
    .poll(async () => {
      await takeTurn(phone.page);
      return handSize(phone.page);
    }, { timeout: 60_000, intervals: [700] })
    .toBeLessThan(7);
  await expect(page.getByText(/Round\s+1\/7/)).toBeVisible();
  await expect(page.locator('[aria-label="Your hand"]')).toHaveCount(0);

  await press(page, "menu");
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await press(page, "b");
  await expect(menu).toHaveCount(0);
  await press(page, "menu");
  await menu.getByRole("button", { name: "End this game" }).focus();
  await press(page, "a");
  const sure = page.getByRole("dialog", { name: "End this game?" });
  await expect(sure.getByRole("button", { name: "Keep playing" })).toBeFocused();
  await press(page, "right");
  await press(page, "a");
  await expect(page.getByText("Scan with your phone to play")).toBeVisible();
  await expect(phone.page.getByText("Game code", { exact: true })).toBeVisible();
  await board.context.close();
  await phone.context.close();
});

test("a table a phone created can be watched but not run", async ({ browser }) => {
  const phone = await newPlayer(browser, "Hosty");
  await phone.page.goto("/");
  await phone.page.getByRole("button", { name: "Play with friends" }).click();
  await phone.page.getByRole("button", { name: "Create a game" }).click();
  await expect(phone.page.getByText("Game code", { exact: true })).toBeVisible();
  const board = await newDesktop(browser);
  await board.page.goto(new URL(phone.page.url()).pathname);
  await expect(board.page.getByText("Hosty", { exact: true })).toBeVisible();
  await expect(board.page.getByText("Host", { exact: true })).toBeVisible();
  for (const name of ["easy", "Start game", "Remove Hosty"]) await expect(board.page.getByRole("button", { name })).toHaveCount(0);
  await expect(phone.page.getByRole("listitem").filter({ hasText: "Hosty" })).toHaveCount(1); // the board took no seat
  await phone.context.close();
  await board.context.close();
});

test("making the window narrow brings the phone game back, and widening it the board", async ({ browser }) => {
  const { context, page } = await newDesktop(browser);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Create a table" })).toBeVisible();
  await page.setViewportSize({ width: 700, height: 900 });
  await expect(page.getByRole("button", { name: "Play vs CPU" })).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-desktop");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect(page.getByRole("button", { name: "Create a table" })).toBeVisible();
  await context.close();
});

const TABLET = { viewport: { width: 1480, height: 924 }, userAgent: "Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36", isMobile: true, hasTouch: true };
for (const [name, device] of [["phone", { viewport: { width: 390, height: 844 } }], ["tablet on its side", TABLET]] as const) {
  test(`a ${name} with a controller still gets the phone game, with its own controller support`, async ({ browser }) => {
    const context = await browser.newContext(device);
    await context.addInitScript(() => localStorage.setItem("zonto:studio-splash-at", String(Date.now())));
    await plugIn(context);
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Play vs CPU" })).toBeEnabled();
    await expect(page.locator("html")).not.toHaveAttribute("data-desktop");
    await press(page, "down");
    await expect(page.locator("html")).toHaveClass(/pad-active/);
    await expect(page.locator("html")).not.toHaveAttribute("data-input");
    await expect(page.locator("[data-glyph], [data-pad-scope], .padkit-kb")).toHaveCount(0);
    await page.goto("/board/ZZZZ");
    await expect(page.getByText("Game not found")).toBeVisible();
    await context.close();
  });
}
