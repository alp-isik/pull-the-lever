// The game on an iPhone with Safari 16.4 to 17.3, which has no checkVisibility().
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vote } from "../../scripts/start-game.js";
import { PHONE } from "../helpers/screens.js";
import { card, openPage, origin, page } from "./player.js";

test("without checkVisibility(), the front page shows, and a double tap on Play votes nothing", async () => {
  await openPage("/privacy", PHONE);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => delete Element.prototype.checkVisibility);
  await page.goto(`${origin}/`);
  const play = page.getByRole("link", { name: "Play", exact: true });
  await page.locator(".scene-stage").first().waitFor();
  const { x, y, width, height } = await play.boundingBox();
  const spot = [x + width / 2, y + height / 2];
  await page.mouse.click(...spot);
  await card(/Leave it/).waitFor();
  await page.mouse.click(...spot);
  await page.waitForTimeout(400);
  assert.equal(await Vote.count(), 0);
  // The first tap that a person aims counts.
  await card(/Leave it/).click();
  await page.getByText("Your pick", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
});
