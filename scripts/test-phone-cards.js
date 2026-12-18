// Check the answer cards of the built game in Chrome on phone screens: a vote never changes their
// size, and every track label of the starter dilemmas fits. It uses a fresh database in memory.
import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";
import starterDilemmas from "../server/src/db/dilemmas.json" with { type: "json" };

// The server reads its settings at import time.
process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
const { default: app } = await import("../server/src/app.js");
const { sequelize } = await import("../server/src/models/index.js");
const { createDilemma } = await import("../server/src/services/dilemmas.js");

const PHONES = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 383, height: 830 },
  { width: 384, height: 832 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

let server;
let browser;
let origin;

before(async () => {
  await sequelize.sync();
  for (const { text, doNothing, pullTheLever } of starterDilemmas) {
    await createDilemma(text, doNothing, pullTheLever);
  }
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: "chrome" });
});

after(async () => {
  await browser?.close();
  server?.close();
  await sequelize.close();
});

async function openPlayPage(phone) {
  const context = await browser.newContext({ viewport: phone, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(`${origin}/play`);
  await page.getByRole("button", { name: /Pull it/ }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

// The top and the height of both cards, in pixels.
function getCardBoxes(page) {
  return page.locator("button[aria-disabled]").evaluateAll((cards) =>
    cards.map((card) => {
      const box = card.getBoundingClientRect();
      return { top: box.top, height: box.height };
    }),
  );
}

for (const phone of PHONES) {
  const size = `${phone.width} x ${phone.height}`;

  // The first vote of a dilemma gives the widest percent: 100%.
  test(`the cards keep their size and place at a vote of 100% on ${size}`, async () => {
    for (const answer of [/Leave it/, /Pull it/]) {
      const page = await openPlayPage(phone);
      const boxesBefore = await getCardBoxes(page);
      // Only this vote counts, so each answer gets its 100%.
      await sequelize.models.Vote.destroy({ where: {} });
      await page.getByRole("button", { name: answer }).tap();
      await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
      assert.match(await page.getByRole("button", { name: answer }).innerText(), /100%/);
      assert.deepEqual(await getCardBoxes(page), boxesBefore);
      await page.context().close();
    }
  });

  test(`every starter track label fits on ${size}`, async () => {
    const page = await openPlayPage(phone);
    const labels = starterDilemmas.flatMap((dilemma) => [
      dilemma.doNothing.trackLabel,
      dilemma.pullTheLever.trackLabel,
    ]);
    // Puts each label in the first card, and keeps the ones that are cut off.
    const cutLabels = await page.evaluate((texts) => {
      const line = document.querySelector("button[aria-disabled] .truncate");
      const label = line.lastElementChild;
      return texts.filter((text) => {
        label.textContent = text;
        return line.scrollWidth > line.clientWidth;
      });
    }, labels);
    assert.deepEqual(cutLabels, []);
    await page.context().close();
  });
}
