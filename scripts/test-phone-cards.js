// Check the Play page of the built game in Chrome: on phones, a vote never changes the size of the
// answer cards, and every track label of the starter dilemmas fits. On every screen, the scene keeps
// its size at a vote, with and without a credit. It uses a fresh database in memory.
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
const { voteLimit } = await import("../server/src/middleware/rateLimits.js");

const PHONES = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 383, height: 830 },
  { width: 384, height: 832 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

// The phones, a phone on its side and two laptops.
const SCREENS = [
  ...PHONES,
  { width: 844, height: 390 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];
// The first starter dilemma has the longest credit, the third one has none.
const CREDIT_DILEMMAS = [0, 2];

let server;
let browser;
let origin;

before(async () => {
  await sequelize.sync();
  for (const { text, doNothing, pullTheLever, key, credit } of starterDilemmas) {
    await createDilemma(text, doNothing, pullTheLever, { key, credit });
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

// skippedCount: how many dilemmas from the start the player has answered already.
async function openPlayPage(phone, skippedCount = 0) {
  const context = await browser.newContext({ viewport: phone, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  // All votes of this script come from one address, so they would reach the limit.
  await voteLimit.resetKey("127.0.0.1");
  const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  for (const dilemma of dilemmas.slice(0, skippedCount)) {
    await page.request.post(`${origin}/api/dilemmas/${dilemma.id}/votes`, {
      data: { optionId: dilemma.options[0].id },
    });
  }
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

// The scene's size and place, and how far the page scrolls, in pixels.
function getSceneBox(page) {
  return page.evaluate(() => {
    const { x, y, width, height } = document.querySelector(".scene-window").getBoundingClientRect();
    const main = document.querySelector("main");
    return { x, y, width, height, scroll: main.scrollHeight - main.clientHeight };
  });
}

// 1 of 5 votes: "Only 20% of people agree with you. Hot take." takes 2 rows on a phone.
async function addOtherVotes(dilemma) {
  const { Vote } = sequelize.models;
  await Vote.destroy({ where: {} });
  await Vote.bulkCreate(
    Array.from({ length: 4 }, (unused, index) => ({
      playerId: `other-player-${index}`,
      dilemmaId: dilemma.id,
      optionId: dilemma.options[1].id,
    })),
  );
}

test("the scene keeps its size at a vote, with and without a credit, and nothing scrolls", async () => {
  for (const screen of SCREENS) {
    const size = `${screen.width} x ${screen.height}`;
    const boxes = [];
    for (const index of CREDIT_DILEMMAS) {
      const page = await openPlayPage(screen, index);
      const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
      await addOtherVotes(dilemmas[index]);
      boxes.push(await getSceneBox(page));
      await page.getByRole("button", { name: /Leave it/ }).click();
      await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
      await page
        .getByText("Only 20% of people agree with you. Hot take.", { exact: true })
        .waitFor();
      const { credit } = starterDilemmas[index];
      assert.equal(
        await page.getByText(credit ?? /^(By|Based on) /, { exact: true }).count(),
        credit ? 1 : 0,
      );
      boxes.push(await getSceneBox(page));
      await page.context().close();
    }
    for (const box of boxes) {
      assert.deepEqual(box, { ...boxes[0], scroll: 0 }, size);
    }
  }
});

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
