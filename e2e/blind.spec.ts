import { expect, test } from "@playwright/test";
import { newPlayer, takeTurn } from "./helpers";

test("the blind last call hides your card until everyone has called", async ({ browser }) => {
  const { context, page } = await newPlayer(browser, "Ann");
  await page.goto("/");
  await page.getByRole("button", { name: /Play vs CPU/ }).click();
  const choice = page.getByRole("switch", { name: /Blind last call/ });
  await expect(choice).toHaveAttribute("aria-checked", "false");
  await choice.click();
  await expect(choice).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Deal me in" }).click();
  await page.waitForURL("**/solo");

  // Skip to the last round: one card each, and our call first.
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("blobs:solo")!);
    const { room } = save;
    const n = room.players.length;
    const me = room.players.findIndex((p: { id: string }) => p.id === "you");
    for (const p of room.players) p.hand = p.hand.slice(0, 1);
    Object.assign(room, { phase: "Call", cardsThisRound: 1, roundNumber: room.startingCards, calls: {}, trick: [], lastTrick: null, played: [], dealerIdx: (me + n - 1) % n, turnIdx: me });
    save.memory = { round: room.roundNumber, tricks: [] };
    localStorage.setItem("blobs:solo", JSON.stringify(save));
  });
  await page.reload();

  const hand = page.locator('[aria-label="Your hand"]');
  await expect(page.getByText("Blind call! Will you win it?")).toBeVisible();
  await expect(hand.getByRole("img", { name: "Your card, face down" })).toBeVisible();
  await expect(hand.locator("button")).toHaveCount(0);
  if (process.env.SHOTS) await page.waitForTimeout(2500).then(() => page.screenshot({ path: `${process.env.SHOTS}/blind-call.png` }));
  expect(await takeTurn(page)).toBe("call");
  await expect(hand.locator("button")).toHaveCount(1);
  await expect(hand.getByRole("img", { name: "Your card, face down" })).toHaveCount(0);
  await context.close();
});
