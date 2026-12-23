// A press on the button of the ride, Enter or Space: the waiting tram backs out to the left until it is out of
// sight, and the tram of the next city rolls in from there to the same place. The player who rides along:
// ride.test.js.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TRAMS } from "../../client/src/components/scene/tram/trams.js";
import { ANSWERS, waitForPictures } from "../../scripts/start-game.js";
import { holdRequests } from "../helpers/steps.js";
import {
  CITIES,
  getButton,
  getOffButton,
  getSavedTram,
  getTrams,
  openFrontPage,
  page,
  SCREENS,
  waitForStart,
  waitForStop,
  waitForTram,
} from "./player.js";

// The whole ride, from the click until the player is back at the lever.
const CHANGE_MS = { least: 2900, most: 3600 };
// How far the tram may come forward when it leans, before it backs out, in CSS px.
const MAX_FORWARD = 6;
// The track is empty only for a moment, between the two trams.
const MAX_UNSEEN_MS = 150;
const SMALLEST_BUTTON = 44;

test("five clicks show all five trams, in the order of the list", async () => {
  assert.deepEqual(TRAMS, CITIES);
  await openFrontPage();
  for (const city of [...CITIES.slice(1), CITIES[0]]) {
    // From the click to the last frame of the drive, in the clock of the page.
    const change = page.evaluate(async () => {
      const button = document.querySelector('[title="Ride to the next city"]');
      const start = await new Promise((resolve) =>
        button.addEventListener("click", ({ timeStamp }) => resolve(timeStamp), { once: true }),
      );
      const isDriving = () => document.querySelector(".scene-tram").getAnimations().length > 0;
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      while (!isDriving()) await nextFrame();
      while (isDriving()) await nextFrame();
      return performance.now() - start;
    });
    await getButton().click();
    const ms = Math.round(await change);
    assert.deepEqual(await getTrams(), [city]);
    assert.ok(ms > CHANGE_MS.least && ms < CHANGE_MS.most, `${city} took ${ms} ms`);
    assert.equal(await getSavedTram(), city);
  }
  assert.deepEqual(page.errors, []);
});

test("more clicks while a tram drives bring no other tram", async () => {
  await openFrontPage();
  await getButton().click();
  await waitForStart();
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  await getButton().click();
  await getButton().dblclick();
  await waitForTram(CITIES[1]);
  await getButton().dblclick();
  await page.waitForTimeout(1500);
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  assert.equal(await getSavedTram(), CITIES[1]);
});

test("the game has the new tram, also after a reload and when it goes on", async () => {
  await openFrontPage();
  await getButton().click();
  await waitForTram(CITIES[1]);
  await waitForStop();
  await page.reload();
  await waitForPictures(page);
  assert.deepEqual(await getTrams(), [CITIES[1]]);

  await page.getByRole("link", { name: "Play" }).click();
  await page.getByRole("button", { name: ANSWERS.top }).click();
  await page.getByRole("button", { name: "Next dilemma" }).waitFor();
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  // After an answer the button is off.
  await getOffButton().waitFor();

  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await getButton().click();
  await waitForTram(CITIES[2]);
  await page.getByRole("link", { name: "Continue (1 of 2)" }).click();
  await page.getByRole("button", { name: ANSWERS.top }).waitFor();
  assert.deepEqual(await getTrams(), [CITIES[2]]);
});

test("with the keyboard: Enter and Space, and the focus stays", async () => {
  await openFrontPage();
  const isFocused = () => getButton().evaluate((button) => button === document.activeElement);
  for (let tabs = 0; tabs < 20 && !(await isFocused()); tabs++) {
    await page.keyboard.press("Tab");
  }
  assert.ok(await isFocused());
  const ring = await getButton().evaluate((button) => getComputedStyle(button).outlineStyle);
  assert.equal(ring, "solid");
  for (const [index, key] of ["Enter", "Space"].entries()) {
    await page.keyboard.press(key);
    await waitForTram(CITIES[index + 1]);
    await waitForStop();
    assert.ok(await isFocused());
  }
  // A screen reader hears which one came.
  await page.getByText("A trolley in the colors of Lisbon").waitFor({ state: "attached" });
});

test("with reduced motion the tram changes at once", async () => {
  await openFrontPage({ reducedMotion: "reduce" });
  await getButton().hover();
  await page.evaluate(() => {
    window.mostTrams = 0;
    window.motions = 0;
    (function look() {
      const trams = document.querySelectorAll(".scene-tram-move").length;
      window.mostTrams = Math.max(window.mostTrams, trams);
      window.motions += document
        .getAnimations()
        .filter(({ effect }) => effect.target.closest?.(".scene-stage")).length;
      requestAnimationFrame(look);
    })();
  });
  await getButton().click();
  await waitForTram(CITIES[1]);
  assert.deepEqual(await page.evaluate(() => [window.mostTrams, window.motions]), [1, 0]);
});

test("the next tram loads only when the player comes near, and none is ever empty", async () => {
  await openFrontPage();
  await page.waitForLoadState("networkidle");
  assert.deepEqual(
    new Set(page.trams.map((picture) => picture.split("/")[0])),
    new Set([CITIES[0]]),
  );
  // The picture takes a while: the old tram waits for it.
  const letGo = await holdRequests(page, "**/tram/**");
  await getButton().hover();
  await page.waitForTimeout(200);
  assert.deepEqual(new Set(page.trams.slice(4)), new Set([`${CITIES[1]}/view-0`]));
  await getButton().click();
  await page.waitForTimeout(400);
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(), CITIES[0]);
  letGo();
  await waitForTram(CITIES[1]);
});

test("when the picture does not load, the old tram stays, and the next press works", async () => {
  await openFrontPage();
  await page.route("**/tram/**", (route) => route.abort());
  await getButton().click();
  await page.waitForTimeout(400);
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(), CITIES[0]);
  await page.unroute("**/tram/**");
  await getButton().click();
  await waitForTram(CITIES[1]);
  assert.deepEqual(page.errors, []);
});

for (const [viewport, path] of SCREENS.flatMap((screen) => [
  [screen, "/"],
  [screen, "/play"],
])) {
  const name = `${path}, ${viewport.width} by ${viewport.height}`;
  test(`the button is in the header, big enough for a finger, and moves nothing, ${name}`, async () => {
    await openFrontPage({ viewport, path });
    await getButton().waitFor();
    // It comes up when it starts to work.
    await getButton().evaluate((button) =>
      Promise.all(button.getAnimations().map((animation) => animation.finished)),
    );
    const getBoxes = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("header a, header button")].map((part) => {
          const { left, right, top, bottom } = part.getBoundingClientRect();
          return { left, right, top, bottom };
        }),
      );
    const [logo, ...buttons] = await getBoxes();
    assert.equal(buttons.length, 3);
    [logo, ...buttons].forEach((part, index, all) => {
      assert.ok(part.left >= 0 && part.right <= viewport.width, "all of it shows");
      assert.ok(index === 0 || part.left >= all[index - 1].right, "two parts lie on each other");
    });
    const { x, y, width, height } = await getButton().boundingBox();
    // The finger may land a little above and below what shows.
    const isHit = await getButton().evaluate(
      (button, points) =>
        points.every(([x, y]) => button.contains(document.elementFromPoint(x, y))),
      [-1, 1].map((side) => [
        x + width / 2 + side * (SMALLEST_BUTTON / 2 - 1),
        y + height / 2 + side * (SMALLEST_BUTTON / 2 - 1),
      ]),
    );
    assert.ok(isHit, "too small for a finger");
    if (path === "/play") {
      const before = await getBoxes();
      await page.getByRole("button", { name: ANSWERS.top }).click();
      await getOffButton().waitFor();
      // The button itself is pressed down.
      assert.deepEqual(
        (await getBoxes()).map(({ left, right }) => [left, right]),
        before.map(({ left, right }) => [left, right]),
      );
    }
  });

  test(`one tram backs out to the left, and the next one comes from there, ${name}`, async () => {
    await openFrontPage({ viewport, path });
    await getButton().waitFor();
    await page.evaluate(() => {
      const view = document.querySelector(".scene-window").getBoundingClientRect();
      window.frames = [];
      (function look() {
        const pictures = [
          ...document.querySelectorAll('.scene-tram-view[data-view="0"] .scene-tram-picture'),
        ];
        const { left, right, bottom } = pictures[0].getBoundingClientRect();
        window.frames.push({
          time: performance.now(),
          count: pictures.length,
          city: pictures[0].href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
          opacity: Number(getComputedStyle(document.querySelector(".scene-tram")).opacity),
          // Not yet behind the soft edge of the window.
          isSeen: right > view.left + view.width * 0.03,
          left,
          right,
          bottom,
        });
        requestAnimationFrame(look);
      })();
    });
    const start = (await page.evaluate(() => window.frames.at(-1))).left;
    await getButton().click();
    await waitForTram(CITIES[1]);
    await waitForStop();
    await page.mouse.move(5, 5);
    // The waiting tram rocks a little at first.
    await page.waitForFunction(
      () => document.querySelector(".tram-wait").getAnimations().length === 0,
    );
    const frames = await page.evaluate(() => window.frames);
    assert.ok(frames.every(({ count, opacity }) => count === 1 && opacity === 1));
    const isNew = ({ city }) => city === CITIES[1];
    const change = frames.findIndex(isNew);
    assert.ok(
      !frames[change].isSeen && !frames[change - 1].isSeen,
      "it changes its colors in sight",
    );
    assert.ok(frames.slice(change).every(isNew));

    const width = frames[0].right - frames[0].left;
    const rock = (14 / 400) * width * 1.5;
    const furthest = Math.max(...frames.map(({ left }) => left)) - start;
    assert.ok(furthest < MAX_FORWARD + rock, `a tram comes ${furthest} px toward the people`);
    assert.ok(Math.abs(frames.at(-1).left - start) < 1 + rock, "the new one stops somewhere else");
    // It goes back all the way, and then only forward.
    const lefts = frames.map(({ left }) => left);
    const wiggle = 2;
    const back = lefts.slice(lefts.indexOf(Math.max(...lefts.slice(0, change))), change);
    assert.ok(back.every((left, index) => index === 0 || left <= back[index - 1] + wiggle));
    const forward = lefts.slice(change);
    assert.ok(forward.every((left, index) => index === 0 || left >= forward[index - 1] - wiggle));
    // Out of sight only for a moment.
    const unseen = frames.filter(({ isSeen }) => !isSeen).map(({ time }) => time);
    const unseenMs = unseen.at(-1) - unseen[0];
    assert.ok(unseenMs < MAX_UNSEEN_MS, `no tram is there for ${unseenMs} ms`);
  });
}
