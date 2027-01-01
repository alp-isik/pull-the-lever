// The second tap of a double tap presses nothing that came with the first one. Taps that a person aims all count.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vote } from "../../scripts/start-game.js";
import { LAPTOP, PHONE, SMALL_PHONE } from "../helpers/screens.js";
import { card, openPage, page } from "./player.js";

// Taps the middle of a part, and once more at that place the moment that newButton is on the page.
// count: what the browser says about the second tap in event.detail. An iPhone can say 1.
async function tapTwice(part, newButton, count) {
  await part.evaluate((element) => {
    const { top, height } = element.getBoundingClientRect();
    window.scrollBy(0, top + height / 2 - innerHeight / 2);
  });
  const { x, y, width, height } = await part.boundingBox();
  const spot = { x: x + width / 2, y: y + height / 2 };
  await page.evaluate(
    ({ spot, name, count }) => {
      window.hasTappedTwice = false;
      const observer = new MutationObserver(() => {
        const button = [...document.querySelectorAll("main button")].find((item) =>
          item.innerText.includes(name),
        );
        if (button) {
          observer.disconnect();
          const place = { clientX: spot.x, clientY: spot.y, detail: count };
          button.dispatchEvent(
            new MouseEvent("click", { bubbles: true, cancelable: true, ...place }),
          );
          window.hasTappedTwice = true;
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });
    },
    { spot, name: newButton, count },
  );
  await page.mouse.click(spot.x, spot.y);
  await page.waitForFunction(() => window.hasTappedTwice);
  await page.waitForTimeout(300);
}

for (const count of [1, 2]) {
  test(`a double tap on Play votes nothing, when the browser counts ${count}`, async () => {
    await openPage("/", PHONE);
    await page.locator(".scene-stage").first().waitFor();
    await tapTwice(page.getByRole("link", { name: /Play/ }), "Leave it", count);
    assert.equal(await page.getByText("Your pick", { exact: true }).count(), 0);
    assert.equal(await Vote.count(), 0);
    // The first tap that a person aims counts.
    await card(/Leave it/).click();
    await page.getByText("Your pick", { exact: true }).waitFor();
  });
}

// On these screens "Leave it" comes under the left side of Play.
for (const viewport of [LAPTOP, SMALL_PHONE]) {
  test(`two presses on Play, 200 ms apart, vote nothing, on ${viewport.width}px`, async () => {
    await openPage("/", viewport);
    await page.locator(".scene-stage").first().waitFor();
    const { x, y, width, height } = await page.getByRole("link", { name: /Play/ }).boundingBox();
    const spot = [x + width / 4, y + height / 2];
    await page.mouse.click(...spot);
    await page.waitForTimeout(200);
    await page.mouse.click(...spot);
    await page.getByText("First question?").waitFor();
    await page.waitForTimeout(400);
    assert.equal(await Vote.count(), 0);
  });
}

// Clicks this place again and again, one click every pause ms.
async function keepClicking(spot, clicks, pause) {
  for (let click = 0; click < clicks; click += 1) {
    await page.mouse.click(...spot);
    await page.waitForTimeout(pause);
  }
}

for (const [clicks, pause] of [
  [3, 300],
  [5, 200],
  [10, 120],
]) {
  test(`${clicks} quick presses on Play, ${pause} ms apart, vote nothing`, async () => {
    await openPage("/", LAPTOP);
    await page.locator(".scene-stage").first().waitFor();
    const { x, y, width, height } = await page.getByRole("link", { name: /Play/ }).boundingBox();
    await keepClicking([x + width / 4, y + height / 2], clicks, pause);
    await page.getByText("First question?").waitFor();
    await page.waitForTimeout(400);
    assert.equal(await Vote.count(), 0);
  });
}

test("after quick presses on Play, a press on the other answer counts at once", async () => {
  await openPage("/", LAPTOP);
  await page.locator(".scene-stage").first().waitFor();
  const { x, y, width, height } = await page.getByRole("link", { name: /Play/ }).boundingBox();
  await keepClicking([x + width / 4, y + height / 2], 3, 200);
  assert.equal(await Vote.count(), 0);
  await card(/Pull/).click();
  await page.getByText("Your pick", { exact: true }).waitFor();
  assert.equal(await Vote.count(), 1);
});

test("a player who keeps pressing an answer gets it in the end", async () => {
  await openPage("/", LAPTOP);
  await page.locator(".scene-stage").first().waitFor();
  const { x, y, width, height } = await page.getByRole("link", { name: /Play/ }).boundingBox();
  await keepClicking([x + width / 4, y + height / 2], 12, 250);
  await page.getByText("Your pick", { exact: true }).waitFor();
});

test("fast taps on the same button, and on two buttons that were there, all count", async () => {
  await openPage("/privacy", PHONE);
  const presses = await page.evaluate(() => {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:0;top:0;z-index:99;display:flex";
    const [left, right] = ["left", "right"].map(() => {
      const button = document.createElement("button");
      button.style.cssText = "width:30px;height:44px";
      return button;
    });
    box.append(left, right);
    document.body.append(box);
    window.presses = 0;
    box.addEventListener("click", () => (window.presses += 1));
    return window.presses;
  });
  assert.equal(presses, 0);
  for (const x of [15, 15, 45, 15, 45, 45]) {
    await page.mouse.click(x, 20);
  }
  assert.equal(await page.evaluate(() => window.presses), 6);
});
