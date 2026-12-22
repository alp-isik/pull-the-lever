// On a phone the picture stands still from the vote to the next question, and the player, the tram and everyone it
// hits are in it. A turn of the phone never plays the drive again.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, FIVE_PEOPLE, waitForPictures } from "../../scripts/start-game.js";
import { addMeasures } from "../helpers/scene-measures.js";
import { blockVotes, openPlayPage, PASSENGERS, PHONE, voteAndPause } from "./round.js";

const PHONES = [
  PHONE,
  { width: 412, height: 915 },
  { width: 375, height: 667 },
  { width: 360, height: 640 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
];
const ON_ITS_SIDE = { width: PHONE.height, height: PHONE.width };
const YOU = { label: "You", people: 1 };
const PULLS = [
  { label: "1 person", people: 1 },
  FIVE_PEOPLE,
  PASSENGERS,
  { label: "5 passengers", people: 5 },
  { label: "Your ex's car", people: 1 },
  { label: "Bag of money", people: 1 },
];
const HIT_PARTS =
  ".scene-round .scene-dead, .scene-round .scene-thing-broken, .scene-round .scene-note";
const VEHICLE = ".scene-round .scene-tram-picture, .scene-round .scene-wreck image";
const PLAYER = ".scene-round .scene-player-frame";
const STEP_MS = 100;
const END_MS = 6000;

// What shows of the parts at a time of the drive, and if all of it is in the window. At the sides a part may go
// past the end by the margin that the cut leaves around a picture.
function getParts(page, ms, selectors) {
  return page.evaluate(
    ([ms, selectors]) => {
      const { scene } = window;
      scene.showTime(ms);
      const { width, height } = scene.getWindowSize();
      return selectors.map((selector) => {
        const boxes = scene.getShownBoxes(selector);
        return {
          count: boxes.length,
          isWhole: boxes.every(
            ({ left, right, top, bottom }) =>
              left > -3 && right < width + 3 && top > 0 && bottom < height,
          ),
          isGone: boxes.every(({ left }) => left > width),
        };
      });
    },
    [ms, selectors],
  );
}

const getFirstHit = (page, side) =>
  page.evaluate((side) => {
    const moving = document.querySelectorAll(
      `.scene-round .scene-doll-knock[data-side="${side}"], .scene-round .scene-item[data-side="${side}"] .scene-thing-move`,
    );
    return Math.min(...[...moving].map((part) => window.scene.getMoveTimes(part).start));
  }, side);

const getCameraPlace = (page) =>
  page.locator(".scene-stage").evaluate((stage) => getComputedStyle(stage).transform);

for (const screen of PHONES) {
  const size = `${screen.width} x ${screen.height}`;

  test(`after a pull, the player, the tram and what it hits are in the picture, ${size}`, async () => {
    for (const round of PULLS) {
      const page = await openPlayPage({ side: "bottom", ...round, screen });
      await blockVotes(page);
      await voteAndPause(page, "bottom");
      const name = `"${round.label}"`;
      const hitMs = await getFirstHit(page, "bottom");
      const [player, tram] = await getParts(page, hitMs - 10, [PLAYER, VEHICLE]);
      assert.deepEqual(player, { count: 1, isWhole: true, isGone: false }, `${name}, player`);
      assert.deepEqual(tram, { count: 1, isWhole: true, isGone: false }, `${name}, tram`);
      const atTheEnd = await getParts(page, END_MS, [PLAYER, VEHICLE, HIT_PARTS]);
      assert.ok(
        atTheEnd.every(({ count, isWhole }) => count > 0 && isWhole),
        `${name}, at the end: ${JSON.stringify(atTheEnd)}`,
      );
      await page.context().close();
    }
  });

  test(`after "Leave it", the player and the dead are in the picture, and the tram drives on, ${size}`, async () => {
    const page = await openPlayPage({ side: "top", ...FIVE_PEOPLE, screen });
    await blockVotes(page);
    await voteAndPause(page, "top");
    const [player, dead, tram] = await getParts(page, END_MS, [PLAYER, HIT_PARTS, VEHICLE]);
    assert.ok(player.isWhole && dead.count === 5 && dead.isWhole);
    assert.ok(tram.isGone);
    await page.context().close();
  });
}

test("on a phone the picture never moves in a drive", async () => {
  for (const screen of [PHONE, ON_ITS_SIDE]) {
    for (const [side, round] of [
      ["top", FIVE_PEOPLE],
      ["bottom", FIVE_PEOPLE],
      ["bottom", PASSENGERS],
      ["bottom", YOU],
    ]) {
      const page = await openPlayPage({ side, ...round, screen });
      const place = await getCameraPlace(page);
      await blockVotes(page);
      await voteAndPause(page, side);
      for (let ms = 0; ms <= END_MS; ms += STEP_MS) {
        await page.evaluate((ms) => window.scene.showTime(ms), ms);
        assert.equal(await getCameraPlace(page), place, `${side}, ${round.label}: ${ms} ms`);
      }
      await page.context().close();
    }
  }
});

// The motions of the drive that still play.
const countDrives = (page) =>
  page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(
          ({ effect, playState }) =>
            playState === "running" && effect.target.closest(".scene-tram-move, .scene-item"),
        )
        .filter((animation) => !(animation instanceof CSSAnimation)).length,
  );

test("a turn of the phone in the middle of a pull shows its end, and the game goes on", async () => {
  const page = await openPlayPage({ side: "bottom", ...FIVE_PEOPLE, screen: PHONE });
  await page.getByRole("button", { name: ANSWERS.bottom }).click();
  await page.waitForTimeout(700);
  assert.ok((await countDrives(page)) > 0);
  await page.setViewportSize(ON_ITS_SIDE);
  await page.waitForTimeout(100);
  // The same staging: the drive plays on. A wide window has another one.
  assert.ok((await countDrives(page)) > 0);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(100);
  assert.equal(await countDrives(page), 0);
  await waitForPictures(page);
  await page.evaluate(addMeasures);
  assert.equal(await page.evaluate(() => window.scene.getDeadDolls("bottom").length), 5);
  await page.setViewportSize(PHONE);
  await page.getByRole("button", { name: "Next dilemma" }).click();
  await page.getByText("Second?").waitFor();
  await page.getByRole("button", { name: ANSWERS.top }).click();
  await page.getByRole("button", { name: "See your results" }).waitFor();
  await page.context().close();
});

test("a turn into another staging in the middle of a ride: the player is back, and an answer counts", async () => {
  const page = await openPlayPage({ side: "bottom", ...FIVE_PEOPLE, screen: PHONE });
  await page.getByRole("button", { name: "Ride to the next city" }).click();
  await page.locator(".scene-rider").waitFor({ state: "attached" });
  await page.waitForTimeout(500);
  const savedTram = await page.evaluate(() => localStorage.getItem("tram"));
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.getByText("Pick a track.").waitFor();
  const shownTram = await page
    .locator(".scene-round .scene-tram-picture")
    .first()
    .getAttribute("href");
  assert.ok(shownTram.includes(`/tram/${savedTram}/`));
  await page.getByRole("button", { name: ANSWERS.bottom }).click();
  await page.getByText("Your pick", { exact: true }).waitFor();
  await page.context().close();
});
