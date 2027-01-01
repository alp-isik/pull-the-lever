// The sky behind the land: the sun by day and the moon at night show on every screen, a flip of the theme switch
// changes them, and the clouds drift on from one question to the next.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SCENE_HEIGHT } from "../../client/src/components/scene/geometry.js";
import { PLACES } from "../../client/src/components/scene/tram/trams.js";
import { waitForPictures } from "../../scripts/start-game.js";
import { getAnswer } from "../helpers/steps.js";
import { openPage, page } from "./player.js";

// The hill behind Istanbul, the highest one.
const HILL_ROW = -22;
// At least this share of the sun is free, beside the roofs and the trees or over them.
const LEAST_FREE = 0.9;
// On the Play page the scene of a small phone has no room for more sky.
const LEAST_FREE_IN_GAME = 0.8;
// A flip takes 1.2 seconds.
const AFTER_FLIP_MS = 1400;

const SCREENS = [
  [1920, 1080],
  [1600, 900],
  [1366, 768],
  [1280, 720],
  [768, 1024],
  [412, 915],
  [390, 844],
  [360, 640],
  [320, 568],
  [844, 390],
];
// Where the highest towers came nearest to the title of the front page.
const TOWER_SCREENS = [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 720],
  [1024, 768],
  ...[1920, 1440, 1366, 1280, 1024].map((width) => [width, 640]),
  [1280, 560],
];
// Among them laptops with the page at 200%.
const LOW_WINDOWS = [
  [640, 400],
  [683, 384],
  [800, 500],
  [844, 390],
  [960, 540],
  [1024, 600],
  [1280, 640],
];

// The toy of the sky in the window, in px, with the row of the hill, or null when it does not show.
function getLight(name) {
  return page.evaluate(
    ([name, hillRow, sceneHeight]) => {
      const light = document.querySelector(`.scene-${name}`);
      if (!light || getComputedStyle(light).visibility === "hidden") return null;
      const toBox = (element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      const stage = document.querySelector(".scene-stage").getBoundingClientRect();
      // As wide as the words, not as the whole page, and as high as their lines.
      const texts = [...document.querySelectorAll("main p, main h1")].map((text) => {
        const words = document.createRange();
        words.selectNodeContents(text);
        const { left, right } = words.getBoundingClientRect();
        return { ...toBox(text), left, right };
      });
      return {
        box: toBox(light),
        window: toBox(document.querySelector(".scene-window")),
        page: toBox(document.querySelector("main")),
        texts,
        hills: stage.top + (hillRow / sceneHeight) * stage.height,
      };
    },
    [name, HILL_ROW, SCENE_HEIGHT],
  );
}

// The top of the land in each column of the window, in px: where its roofs, towers and trees begin. left: of the first
// column.
function getSkyline() {
  return page.evaluate(async () => {
    const SOLID = 60;
    const { left, right } = document.querySelector(".scene-window").getBoundingClientRect();
    const tops = Array(Math.ceil(right - left)).fill(Infinity);
    for (const tile of document.querySelectorAll(".scene-tile:not(.is-mirrored)")) {
      const box = tile.getBoundingClientRect();
      const image = new Image();
      image.src = getComputedStyle(tile).backgroundImage.match(/url\("(.+?)"\)/)[1];
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      const scale = box.width / image.width;
      for (let x = 0; x < image.width; x++) {
        const column = Math.floor(box.left + x * scale - left);
        if (!(column in tops)) continue;
        let row = 0;
        while (row < image.height && data[(row * image.width + x) * 4 + 3] < SOLID) row++;
        tops[column] = Math.min(tops[column], box.top + row * scale);
      }
    }
    return { left, tops };
  });
}

// The share of a box that no roof, tower or tree hides.
function getFreeShare(box, { left, tops }) {
  const columns = tops.slice(Math.floor(box.left - left), Math.ceil(box.right - left));
  const free = columns.map((top) => Math.min(1, (top - box.top) / (box.bottom - box.top)));
  return free.reduce((sum, share) => sum + Math.max(0, share), 0) / columns.length;
}

test("in a low window the number of the dilemma is over the hills and the roofs", async () => {
  for (const [width, height] of LOW_WINDOWS) {
    await openPage("/play", { tram: "istanbul", viewport: { width, height } });
    const { texts, hills } = await getLight("sun");
    // The first text is the line with the place and the number. It has 5 px of room under the letters.
    const letters = texts[0].bottom - 5;
    assert.ok(letters <= hills, `${width} x ${height}: ${(letters - hills).toFixed()} px too low`);
    await page.context().close();
  }
});

// Runs check(tram, width, height) on a page for each tram, in each size of its window.
async function forEachScreen(path, trams, screens, check) {
  for (const tram of trams) {
    await openPage(path, { tram });
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      await check(tram, width, height);
    }
    await page.context().close();
  }
}

const areOverlapping = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

for (const path of ["/play", "/"]) {
  test(`the sun shows whole over the roofs and beside the text on every screen, on ${path}`, async () => {
    await forEachScreen(path, Object.keys(PLACES), SCREENS, async (tram, width, height) => {
      const { box, window, page: main, texts } = await getLight("sun");
      const where = `${tram}, ${width} x ${height}`;
      // 4% of the window fades out at each side.
      const fade = (window.right - window.left) * 0.04;
      assert.ok(box.left > window.left + fade && box.right < window.right - fade, where);
      assert.ok(box.top >= window.top && box.top >= main.top - 1, `${where}: cut at the top`);
      const free = getFreeShare(box, await getSkyline());
      const leastFree = path === "/" ? LEAST_FREE : LEAST_FREE_IN_GAME;
      assert.ok(free >= leastFree, `${where}: ${free.toFixed(2)} of it is free`);
      assert.ok(!texts.some((text) => areOverlapping(box, text)), `${where}: behind a text`);
    });
  });
}

test("the front page cuts no tower of a city off", async () => {
  const trams = ["istanbul", "oslo", "melbourne"];
  await forEachScreen("/", trams, TOWER_SCREENS, async (tram, width, height) => {
    const top = await page.evaluate(
      () => document.querySelector(".scene-window").getBoundingClientRect().top,
    );
    const { tops } = await getSkyline();
    const room = Math.min(...tops) - top;
    assert.ok(room >= 0, `${tram}, ${width} x ${height}: ${-room.toFixed(1)} px cut off`);
  });
});

const flip = () => page.locator("header button").last().click();

test("a flip of the theme switch: the sun goes down, and the moon comes up", async () => {
  await openPage("/play", { tram: "countryside" });
  assert.equal(await getLight("moon"), null);
  const sun = await getLight("sun");
  await flip();
  // The first frames show the sun on its way down.
  await page.waitForFunction(
    (top) => document.querySelector(".scene-sun").getBoundingClientRect().top > top + 5,
    sun.box.top,
    { polling: "raf" },
  );
  await page.waitForTimeout(AFTER_FLIP_MS);
  assert.equal(await getLight("sun"), null);
  const moon = await getLight("moon");
  // It stands where the sun was.
  const getMiddle = ({ left, right }) => (left + right) / 2;
  assert.ok(Math.abs(getMiddle(moon.box) - getMiddle(sun.box)) < 1);
  await flip();
  await page.waitForTimeout(AFTER_FLIP_MS);
  assert.equal(await getLight("moon"), null);
  assert.deepEqual((await getLight("sun")).box, sun.box);
});

test("with reduced motion the sun and the moon change at once, and the clouds stand still", async () => {
  await openPage("/play", { tram: "countryside", reducedMotion: "reduce" });
  const getClouds = () =>
    page
      .locator(".scene-cloud-way")
      .evaluateAll((clouds) => clouds.map((cloud) => cloud.getBoundingClientRect().left));
  const before = await getClouds();
  await flip();
  // The scene turns when its pictures of the night are there, and then in one step.
  await page.waitForFunction(() => document.documentElement.dataset.pictures === "night");
  assert.equal(await getLight("sun"), null);
  assert.ok(await getLight("moon"));
  await page.waitForTimeout(500);
  assert.deepEqual(await getClouds(), before);
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: "Next dilemma" }).click();
  await page.getByText("Second?").waitFor();
  assert.deepEqual(await getClouds(), before);
});

// The biggest step in color from one row of the screen to the next in the free sky, at one side of the window. row:
// how far down, as a row of the stage.
async function getBiggestStep(row) {
  await page.addStyleTag({ content: ".scene-stage, .scene-sky-toy { visibility: hidden }" });
  const clip = await page.evaluate((share) => {
    const { top, right } = document.querySelector(".scene-window").getBoundingClientRect();
    const stage = document.querySelector(".scene-stage").getBoundingClientRect();
    return { x: right - 30, y: top, width: 1, height: stage.top + share * stage.height - top };
  }, row / SCENE_HEIGHT);
  const picture = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (picture) => {
    const image = new Image();
    image.src = `data:image/png;base64,${picture}`;
    await image.decode();
    const canvas = new OffscreenCanvas(1, image.height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, 1, image.height);
    const steps = Array.from({ length: data.length - 4 }, (_, at) => data[at + 4] - data[at]);
    return Math.max(...steps.map(Math.abs));
  }, picture);
}

test("on a phone no line goes through the sky", async () => {
  // Above the lowest hill between two others.
  const LAST_SKY_ROW = 100;
  for (const [width, height] of [
    [390, 844],
    [360, 640],
    [320, 568],
  ]) {
    await openPage("/play", { tram: "countryside", viewport: { width, height } });
    const step = await getBiggestStep(LAST_SKY_ROW);
    assert.ok(step <= 4, `${width} x ${height}: a step of ${step}`);
    await page.context().close();
  }
});

test("the clouds drift on from one question to the next, without a jump", async () => {
  await openPage("/play", { tram: "countryside" });
  const getClouds = () =>
    page.evaluate(() => {
      const { left, width } = document.querySelector(".scene-window").getBoundingClientRect();
      return [...document.querySelectorAll(".scene-cloud-way")].map(
        (cloud) => (cloud.getBoundingClientRect().left - left) / width,
      );
    });
  await getAnswer(page, "top").click();
  const next = page.getByRole("button", { name: "Next dilemma" });
  await next.waitFor();
  const before = await getClouds();
  await next.click();
  await page.getByText("Second?").waitFor();
  await waitForPictures(page);
  const after = await getClouds();
  after.forEach((place, index) => {
    const moved = place - before[index];
    assert.ok(moved > 0 && moved < 0.02, `cloud ${index + 1} moved ${moved} of the window`);
  });
});

test("only the sky of the mode loads", async () => {
  for (const [theme, shown, hidden] of [
    ["light", "sun", /moon|star|night/],
    ["dark", "moon", /sun|day/],
  ]) {
    await openPage("/", { tram: "oslo", theme });
    const names = await page.evaluate(() =>
      performance.getEntriesByType("resource").map(({ name }) => name),
    );
    const sky = names.filter((name) => name.includes("/scene/sky/"));
    assert.ok(sky.some((name) => name.includes(`/${shown}-`)));
    assert.ok(!sky.some((name) => hidden.test(name)), sky.join("\n"));
    await page.context().close();
  }
});
