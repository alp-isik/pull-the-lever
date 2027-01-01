// How heavy the first question is, for a player with nothing in the cache: all pictures that load before the player
// points at an answer, also the hidden ones that come after those that show.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { createDilemma, startGame, stopGame } from "../../scripts/start-game.js";
import { TOUCH_PHONE } from "../helpers/screens.js";

// The heaviest city is a few KB under them. More than that is a picture that got too heavy, or one that loads too early.
const LIMITS_KB = { light: 305, dark: 280 };
const TRAMS = ["istanbul", "oslo", "lisbon", "melbourne", "countryside"];

// What a card shows after a vote loads with the hidden pictures (toy.css: toy-after-vote).
const CARD_PICTURES = ["picked", "sign"];

// True when every picture of the scene that may load before the player points at an answer is there, the hidden ones
// too, and those of the cards. Chrome notes a picture when all of it is there. Runs in the page.
function hasAllPictures(cardPictures) {
  const addresses = performance.getEntriesByType("resource").map(({ name }) => name);
  const images = [...document.querySelectorAll(".scene-stage image[href]")];
  return (
    document.querySelector('.scene-tram-view[data-view="3"] .scene-tram-picture[href]') !== null &&
    images.every((image) => addresses.includes(new URL(image.href.baseVal, location).href)) &&
    cardPictures.every((name) => addresses.some((address) => address.includes(`/${name}-`)))
  );
}

let browser;
let origin;

before(async () => {
  ({ browser, origin } = await startGame());
  const file = new URL("../../server/src/db/dilemmas.json", import.meta.url);
  const [{ text, doNothing, pullTheLever }] = JSON.parse(readFileSync(file, "utf8"));
  await createDilemma(text, doNothing, pullTheLever);
});

after(stopGame);

for (const [colorScheme, limitKb] of Object.entries(LIMITS_KB)) {
  for (const tram of TRAMS) {
    test(`the pictures of the first question, ${tram}, ${colorScheme}: up to ${limitKb} KB`, async () => {
      const context = await browser.newContext({ ...TOUCH_PHONE, colorScheme });
      await context.addInitScript((name) => localStorage.setItem("tram", name), tram);
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      await page.goto(`${origin}/play`);
      await page.waitForFunction(hasAllPictures, CARD_PICTURES);
      // For one that nobody expects.
      await page.waitForTimeout(500);
      const pictures = await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter(({ name }) => name.endsWith(".webp"))
          .map(({ name, transferSize }) => ({ name: name.split("/assets/").at(-1), transferSize })),
      );
      const kb = pictures.reduce((sum, { transferSize }) => sum + transferSize, 0) / 1024;
      const heaviest = pictures.toSorted((a, b) => b.transferSize - a.transferSize).slice(0, 5);
      assert.ok(kb > 200, `only ${Math.round(kb)} KB: not everything has loaded`);
      assert.ok(
        kb <= limitKb,
        `${Math.round(kb)} KB, the heaviest: ${heaviest.map(({ name }) => name).join(", ")}`,
      );
      await context.close();
    });
  }
}
