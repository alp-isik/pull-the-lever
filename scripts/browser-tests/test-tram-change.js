// Check the tram of the front page in the built game in Chrome: a click, Enter or Space sends it off, and
// the tram of the next city takes its place, also in the game. It uses a database in memory.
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
const CITIES = ["istanbul", "oslo", "lisbon", "melbourne"];
// The whole change takes about a second.
const CHANGE_MS = { least: 700, most: 1300 };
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

// The cities of the trams in the scene: the one that drives off, when there is one, and the one that stays.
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

test("four clicks show the trams of all four cities, in the order of the list", async () => {
  assert.deepEqual(TRAMS, CITIES);
  await openFrontPage();
  for (const city of [...CITIES.slice(1), CITIES[0]]) {
    // From the click to the last frame of the drive, in the clock of the page.
    const change = page.evaluate(async () => {
      const button = document.querySelector(".scene-tram-button");
      const start = await new Promise((resolve) =>
        button.addEventListener("click", ({ timeStamp }) => resolve(timeStamp), { once: true }),
      );
      const isDriving = () => document.querySelector(".scene-tram-leaving") !== null;
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      while (!isDriving()) await nextFrame();
      while (isDriving()) await nextFrame();
      return performance.now() - start;
    });
    await getButton().click();
    const ms = Math.round(await change);
    await waitForTram(city);
    assert.ok(ms > CHANGE_MS.least && ms < CHANGE_MS.most, `${city} took ${ms} ms`);
    assert.equal(await getSavedTram(), city);
  }
  assert.deepEqual(page.errors, []);
});

test("a click while the trams drive does nothing", async () => {
  await openFrontPage();
  await getButton().click();
  await page.locator(".scene-tram-leaving").waitFor({ state: "attached" });
  assert.deepEqual(await getTrams(), CITIES.slice(0, 2));
  await getButton().click();
  await getButton().dblclick();
  await waitForTram(CITIES[1]);
  await page.waitForTimeout(300);
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  assert.equal(await getSavedTram(), CITIES[1]);
});

test("the game has the new tram, also after a reload and when it goes on", async () => {
  await openFrontPage();
  await getButton().click();
  await waitForTram(CITIES[1]);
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

  test(`no tram drives over the people, ${name}`, async () => {
    await openFrontPage({ viewport });
    await getButton().click();
    await page.locator(".scene-tram-leaving").waitFor({ state: "attached" });
    const moments = await page.evaluate(() => {
      const leaving = document.querySelector(".scene-tram-leaving");
      const coming = document.querySelector(".scene-tram");
      const picture = (group) => group.querySelector(".scene-tram-picture").getBoundingClientRect();
      const people = document
        .querySelector('.scene-item[data-side="top"] .scene-doll-pictures')
        .getBoundingClientRect();
      const animations = [leaving, coming].flatMap((group) => group.getAnimations());
      animations.forEach((animation) => animation.pause());
      return Array.from({ length: 51 }, (_, step) => {
        animations.forEach((animation) => (animation.currentTime = step * 20));
        return {
          isSeen: getComputedStyle(leaving).opacity > 0.02,
          toPeople: people.left - picture(leaving).right,
          toOther: picture(leaving).left - picture(coming).right,
        };
      });
    });
    assert.ok(moments[0].isSeen);
    assert.ok(!moments.at(-1).isSeen);
    for (const { toPeople, toOther } of moments.filter(({ isSeen }) => isSeen)) {
      assert.ok(toPeople > 0, `the old tram is ${-toPeople} px past the first person`);
      assert.ok(toOther > 0, `the new tram is ${-toOther} px into the old one`);
    }
  });
}
