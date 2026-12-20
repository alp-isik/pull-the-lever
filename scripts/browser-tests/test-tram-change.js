// Check the tram of the front page in the built game in Chrome: after a click, Enter or Space it backs out
// to the left until it is out of sight, and the tram of the next city rolls in from there to the same
// place, also in the game. It uses a database in memory.
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import { TRAMS } from "../../client/src/components/scene/trams.js";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  waitForPictures,
} from "../start-game.js";

const LAPTOP = { width: 1280, height: 800 };
const SCREENS = [
  LAPTOP,
  { width: 1920, height: 1000 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
];
const CITIES = ["istanbul", "oslo", "lisbon", "melbourne", "countryside"];
// The whole change is one quick move.
const CHANGE_MS = { least: 1500, most: 2100 };
// How far the tram may come forward when it leans, before it backs out, in CSS px.
const MAX_FORWARD = 6;
// The track is empty only for a moment, between the two trams.
const MAX_UNSEEN_MS = 150;
const SMALLEST_BUTTON = 44;

let browser;
let origin;
let page;

before(async () => {
  ({ browser, origin } = await startGame());
  await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
  await createDilemma("Second?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
});

afterEach(() => page.context().close());

after(stopGame);

// The front page for a player with the first tram of the list. page.trams: the addresses of the tram
// pictures that the page asked for.
async function openFrontPage({ viewport = LAPTOP, reducedMotion } = {}) {
  const context = await browser.newContext({
    viewport,
    reducedMotion,
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: "tram", value: CITIES[0] }] }],
    },
  });
  page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.trams = [];
  page.on("request", (request) => {
    const [, picture] = request.url().match(/\/tram\/([a-z]+\/[a-z]+(-\d+)?)/) ?? [];
    if (picture) {
      page.trams.push(picture);
    }
  });
  page.errors = [];
  page.on("pageerror", (error) => page.errors.push(error.message));
  await page.goto(origin);
  await page.locator(".scene-stage").waitFor();
  await waitForPictures(page);
}

const getButton = () => page.getByRole("button", { name: "Change the trolley" });
const getSavedTram = () => page.evaluate(() => localStorage.getItem("tram"));

// The cities of all trams in the scene.
function getTrams() {
  return page.evaluate(() =>
    [...document.querySelectorAll('.scene-tram-view[data-view="0"] .scene-tram-picture')].map(
      (image) => image.href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
    ),
  );
}

async function waitForTram(city) {
  await page.waitForFunction(
    (city) => {
      const images = document.querySelectorAll('.scene-tram-view[data-view="0"] image');
      return images.length === 1 && images[0].href.baseVal.includes(`/tram/${city}/`);
    },
    city,
    { polling: "raf" },
  );
}

async function waitForMotion(isDriving) {
  await page.waitForFunction(
    (isDriving) => document.querySelector(".scene-tram").getAnimations().length > 0 === isDriving,
    isDriving,
    { polling: "raf" },
  );
}

const waitForDrive = () => waitForMotion(true);
// For a tram that is on its way in.
const waitForStop = () => waitForMotion(false);

test("five clicks show all five trams, in the order of the list", async () => {
  assert.deepEqual(TRAMS, CITIES);
  await openFrontPage();
  for (const city of [...CITIES.slice(1), CITIES[0]]) {
    // From the click to the last frame of the drive, in the clock of the page.
    const change = page.evaluate(async () => {
      const button = document.querySelector(".scene-tram-button");
      const start = await new Promise((resolve) =>
        button.addEventListener("click", ({ timeStamp }) => resolve(timeStamp), { once: true }),
      );
      const isDriving = () => document.querySelector(".scene-tram").getAnimations().length > 0;
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      while (!isDriving()) await nextFrame();
      // Between its two ways no motion runs for a moment.
      let end = performance.now();
      while (performance.now() - end < 100) {
        if (isDriving()) end = performance.now();
        await nextFrame();
      }
      return end - start;
    });
    await getButton().click();
    const ms = Math.round(await change);
    assert.deepEqual(await getTrams(), [city]);
    assert.ok(ms > CHANGE_MS.least && ms < CHANGE_MS.most, `${city} took ${ms} ms`);
    assert.equal(await getSavedTram(), city);
  }
  assert.deepEqual(page.errors, []);
});

test("a click while a tram drives does nothing", async () => {
  await openFrontPage();
  await getButton().click();
  await waitForDrive();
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
  // The Play page has no such button.
  assert.equal(await getButton().count(), 0);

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
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await page.route("**/tram/**", async (route) => {
    await isFree;
    await route.continue();
  });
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

for (const viewport of SCREENS) {
  const name = `${viewport.width} by ${viewport.height}`;
  test(`the button lies on the tram and is big enough for a finger, ${name}`, async () => {
    await openFrontPage({ viewport });
    const boxes = await page.evaluate(() => {
      const getBox = (selector) =>
        document.querySelector(selector).getBoundingClientRect().toJSON();
      return {
        button: getBox(".scene-tram-button"),
        tram: getBox(".scene-tram-picture"),
        scene: getBox(".scene-window"),
      };
    });
    const { button, tram, scene } = boxes;
    assert.ok(button.width >= SMALLEST_BUTTON && button.height >= SMALLEST_BUTTON);
    assert.ok(button.left >= scene.left && button.top >= scene.top, "all of it shows");
    assert.ok(button.bottom <= scene.bottom);
    // Over the part of the tram that shows.
    const shownLeft = Math.max(tram.left, scene.left + scene.width * 0.06);
    assert.ok(Math.abs(button.left - shownLeft) < 2, `${button.left} and ${shownLeft}`);
    assert.ok(Math.abs(button.top - tram.top) < 2);
    assert.ok(button.right >= tram.right - 2 && button.bottom >= tram.bottom - 2);
  });

  test(`one tram backs out to the left, and the next one comes from there, ${name}`, async () => {
    await openFrontPage({ viewport });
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
    // The waiting tram rocks a little at first, and it hops under the mouse.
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
