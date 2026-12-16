// Check the built game in Chrome with one dilemma and a fresh database in memory.
import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { chromium } from "playwright-core";

// The server reads its settings at import time.
process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
const { default: app } = await import("../server/src/app.js");
const { Vote, sequelize } = await import("../server/src/models/index.js");
const { createFiveOrOneDilemma } = await import("../server/test/helpers.js");

test("a keyboard vote on the last dilemma", async (t) => {
  t.after(() => sequelize.close());
  await sequelize.sync();
  const dilemma = await createFiveOrOneDilemma();
  await Vote.bulkCreate(
    Array.from({ length: 300 }, (_, index) => ({
      playerId: `other-player-${index}`,
      dilemmaId: dilemma.id,
      optionId: dilemma.Options[0].id,
    })),
  );

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  await page.route("**/*", (route) => {
    if (new URL(route.request().url()).origin === origin) {
      return route.continue();
    }
    return route.abort();
  });

  let votes = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/votes")) {
      votes += 1;
    }
  });
  await page.goto(`${origin}/play`);
  const card = page.getByRole("button", { name: /Pull the lever/i });
  await card.press("Enter");
  await page.getByText("Your pick", { exact: true }).waitFor();
  await t.test("focus stays on the card during the drive", async () => {
    // Chrome can move focus after the first paint of a disabled button.
    const focus = await card.evaluate(async (button) => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return document.activeElement === button ? "picked card" : document.activeElement.tagName;
    });
    assert.equal(focus, "picked card");
    await page.keyboard.press("Enter");
  });

  const next = page.getByRole("button", { name: /See your results/ });
  await next.waitFor();
  assert.equal(votes, 1);
  assert.equal(await next.evaluate((button) => button === document.activeElement), true);
  await t.test("one vote out of 301 shows on the card and in the result", async () => {
    assert.match(await card.innerText(), /<1%/);
    assert.match(await card.ariaSnapshot(), /less than 1%/);
    assert.match(await page.locator("body").innerText(), /Less than 1% of people agree/);
  });

  await page.keyboard.press("Enter");
  await page.getByText("All your answers").click();
  await t.test("the verdict and the list show the small share", async () => {
    assert.match(await page.locator("body").innerText(), /Less than 1% agreed/);
    assert.match(await page.locator("details").innerText(), /Pull the lever · less than 1%/);
  });
});
