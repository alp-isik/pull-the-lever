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
// The first part of the ride, in its own clock: the player is in the tram and it leaves, and it is out of sight.
const AWAY = { leaves: 910, end: 1600 };
// How far the tram may come forward when it leans, before it backs out, in CSS px.
const MAX_FORWARD = 6;
// The track is empty only for a moment, between the two trams: in the clock of the ride, and the frames in which the
// ride stands still for its new picture. A slow computer needs longer for a frame, but not more frames.
const MAX_UNSEEN_MS = 140;
const MAX_STILL_FRAMES = 4;
const SMALLEST_BUTTON = 44;

test("five clicks show all five trams, in the order of the list", async () => {
  assert.deepEqual(TRAMS, CITIES);
  await openFrontPage();
  for (const city of [...CITIES.slice(1), CITIES[0]]) {
    // From the click to the last frame of the drive, in the clock of the page.
    const change = page.evaluate(async () => {
      const button = document.querySelector('[title="Change the trolley and the city"]');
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
      // The motions of the tram: away, and back with the next one.
      window.drives = new Set();
      (function look() {
        const pictures = [
          ...document.querySelectorAll('.scene-tram-view[data-view="0"] .scene-tram-picture'),
        ];
        const { left, right, bottom } = pictures[0].getBoundingClientRect();
        const tram = document.querySelector(".scene-tram");
        const [drive] = tram.getAnimations();
        if (drive) {
          window.drives.add(drive);
        }
        window.frames.push({
          time: document.timeline.currentTime,
          // How far this part of the ride is, in ms. Each of the two trams has its own part.
          clock: drive?.currentTime,
          count: pictures.length,
          city: pictures[0].href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
          opacity: Number(getComputedStyle(tram).opacity),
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
    // The next one starts out of sight, in the spot where the old one ended. The last frame of the old one can be a
    // little before that spot, but its part of the ride goes to the end.
    const [away, back] = await page.evaluate(() =>
      [...window.drives].map((drive) => drive.effect.getKeyframes().map((pose) => pose.transform)),
    );
    const last = frames[change - 1];
    assert.ok(!frames[change].isSeen && away.at(-1) === back[0], "it changes its colors in sight");
    assert.ok(last.clock + frames[change].time - last.time >= AWAY.end, "it changes too early");
    assert.ok(frames.slice(change).every(isNew));

    const width = frames[0].right - frames[0].left;
    const rock = (14 / 400) * width * 1.5;
    const furthest = Math.max(...frames.map(({ left }) => left)) - start;
    assert.ok(furthest < MAX_FORWARD + rock, `a tram comes ${furthest} px toward the people`);
    assert.ok(Math.abs(frames.at(-1).left - start) < 1 + rock, "the new one stops somewhere else");
    // It stays in its place until the player is in it.
    const ride = frames.filter(({ clock }) => clock !== undefined);
    const old = ride.filter((frame) => !isNew(frame));
    const isWaiting = ({ clock }) => clock < AWAY.leaves;
    const isInPlace = ({ left }) => Math.abs(left - start) < MAX_FORWARD + rock;
    assert.ok(old.filter(isWaiting).every(isInPlace), "it leaves without the player");
    // It leans forward, goes back all the way, and the next one only comes forward.
    const wiggle = 2;
    const isOneWay = (way) =>
      way.every((x, index) => index === 0 || x >= Math.max(...way.slice(0, index)) - wiggle);
    const lefts = old.filter((frame) => !isWaiting(frame)).map(({ left }) => left);
    const wayOut = lefts.slice(lefts.indexOf(Math.max(...lefts)));
    assert.ok(isOneWay(wayOut.map((left) => -left)), "it comes forward on its way out");
    const wayIn = frames.slice(change).map(({ left }) => left);
    assert.ok(isOneWay(wayIn), "the new one goes back on its way in");
    // Out of sight only for a moment.
    const goneAt = old.find(({ isSeen }) => !isSeen)?.clock ?? AWAY.end;
    const backAt = ride.findLast(({ isSeen }) => !isSeen).clock;
    const unseenMs = AWAY.end - goneAt + backAt;
    assert.ok(unseenMs < MAX_UNSEEN_MS, `no tram is there for ${unseenMs} ms`);
    const isStill = ({ clock, isSeen }) => !isSeen && (clock === AWAY.end || clock === 0);
    const still = ride.filter(isStill).length;
    assert.ok(still <= MAX_STILL_FRAMES, `the ride stands still for ${still} frames`);
  });
}
