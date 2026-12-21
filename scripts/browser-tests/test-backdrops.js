// Check what lies behind the tracks in the built game in Chrome: the city of the tram, and how it changes
// with the tram. It uses a database in memory.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { after, afterEach, before, test } from "node:test";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  waitForPictures,
} from "../start-game.js";
import { FAR_LIFT, SCENE_HEIGHT } from "../../client/src/components/scene/geometry.js";
import { RIVER_TOP } from "../art/cities.js";

const BACKDROPS_FOLDER = "client/src/assets/scene/backdrops";
const LAPTOP = { width: 1280, height: 800 };
const PASSENGERS = { label: "2 passengers", people: 2 };
// With this as the random number, the tram after lisbon is oslo.
const RANDOM_OSLO = 0.4;

let browser;
let origin;
let page;

before(async () => {
  ({ browser, origin } = await startGame());
  await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(PASSENGERS));
  await createDilemma("Second?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
});

afterEach(() => page.context().close());

after(stopGame);

// The page for a player with this tram. page.backdrops: the backdrop pictures that it asked for.
async function openPage(path, { tram, theme = "light", reducedMotion, viewport = LAPTOP } = {}) {
  const context = await browser.newContext({
    viewport,
    reducedMotion,
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [
            { name: "tram", value: tram },
            { name: "theme", value: theme },
          ],
        },
      ],
    },
  });
  await context.addInitScript((number) => {
    Math.random = () => number;
  }, RANDOM_OSLO);
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.backdrops = [];
  page.on("request", (request) => {
    const [, picture] = request.url().match(/\/backdrops\/([a-z]+\/[a-z]+-\d)/) ?? [];
    if (picture) {
      page.backdrops.push(picture);
    }
  });
  await page.goto(origin + path);
  await page.locator(".scene-stage").waitFor();
  await waitForPictures(page);
  await page.waitForLoadState("networkidle");
}

const getTramButton = () => page.getByRole("button", { name: "Change the trolley" });
const getAnswer = (side) => page.getByRole("button", { name: ANSWERS[side] });

// The pictures on the stage, from left to right, such as ["hills/day-1"]. The mirrored tile at the start
// of a game counts too.
function getShown() {
  return page.evaluate(() =>
    [...document.querySelectorAll(".scene-tile")].map(
      (tile) =>
        getComputedStyle(tile).backgroundImage.match(/\/backdrops\/([a-z]+\/[a-z]+-\d)/)?.[1],
    ),
  );
}

// How far the backdrop lies above the stage, in scene units (scene.css copies FAR_LIFT).
function getFarLift() {
  return page.evaluate((sceneHeight) => {
    const stage = document.querySelector(".scene-stage").getBoundingClientRect();
    const tile = document.querySelector(".scene-tile").getBoundingClientRect();
    return Math.round(((stage.top - tile.top) / stage.height) * sceneHeight);
  }, SCENE_HEIGHT);
}

function waitForShown(pictures) {
  return page.waitForFunction(
    (expected) =>
      [...document.querySelectorAll(".scene-tile")]
        .map((tile) => getComputedStyle(tile).backgroundImage)
        .map((image) => image.match(/\/backdrops\/([a-z]+\/[a-z]+-\d)/)?.[1])
        .join() === expected,
    pictures.join(),
    { polling: "raf" },
  );
}

// Holds back these backdrop pictures until the test calls the function that comes back.
async function holdPictures(name) {
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await page.route(`**/backdrops/${name}/**`, async (route) => {
    await isFree;
    await route.continue();
  });
  return letGo;
}

for (const { tram, theme, picture } of [
  { tram: "oslo", theme: "light", picture: "oslo/day" },
  { tram: "oslo", theme: "dark", picture: "oslo/night" },
  { tram: "istanbul", theme: "light", picture: "istanbul/day" },
  { tram: "lisbon", theme: "light", picture: "lisbon/day" },
  { tram: "melbourne", theme: "dark", picture: "melbourne/night" },
]) {
  test(`the ${tram} tram, ${theme}: ${picture}, and no other picture loads`, async () => {
    await openPage("/", { tram, theme });
    assert.deepEqual(await getShown(), [`${picture}-1`, `${picture}-1`]);
    assert.equal(await getFarLift(), FAR_LIFT);
    assert.deepEqual(new Set(page.backdrops), new Set([`${picture}-1`]));
    page.backdrops = [];

    await page.goto(`${origin}/play`);
    await waitForPictures(page);
    await page.waitForLoadState("networkidle");
    assert.deepEqual(await getShown(), [`${picture}-1`, `${picture}-1`]);
    await getAnswer("top").click();
    await page.getByRole("button", { name: "Next dilemma" }).click();
    await waitForShown([`${picture}-1`, `${picture}-2`]);
    assert.deepEqual(new Set(page.backdrops), new Set([`${picture}-1`, `${picture}-2`]));
    // The tiles of one city join, so no quay end lies over the join.
    assert.equal(await page.locator(".scene-join-end").count(), 0);
  });
}

test("a click on the tram changes the backdrop with it", async () => {
  await openPage("/", { tram: "istanbul" });
  await getTramButton().click();
  const { distance, sums } = await page.evaluate(async () => {
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const isBlending = () => document.querySelector(".is-blending") !== null;
    const tram = document.querySelector(".scene-tram-picture");
    const getRight = () => tram.getBoundingClientRect().right;
    const left = document.querySelector(".scene-window").getBoundingClientRect().left;
    let distance = 0;
    while (!isBlending()) {
      distance = getRight() - left;
      await nextFrame();
    }
    const sums = [];
    while (isBlending()) {
      const layers = [...document.querySelectorAll(".scene-backdrop")];
      sums.push(layers.reduce((sum, layer) => sum + Number(getComputedStyle(layer).opacity), 0));
      await nextFrame();
    }
    return { distance, sums };
  });
  // It starts when the old tram is out of sight, or a frame before that.
  assert.ok(distance < 40, `the tram still shows ${distance} px`);
  // The two blend: together they are always one full picture.
  assert.ok(sums.length > 5, `${sums.length} frames`);
  for (const sum of sums) {
    assert.ok(Math.abs(sum - 1) < 0.02, `${sum}`);
  }
  assert.deepEqual(await getShown(), ["oslo/day-1", "oslo/day-1"]);

  await page.waitForTimeout(1200);
  await getTramButton().click();
  await waitForShown(["lisbon/day-1", "lisbon/day-1"]);
  // After the blend only the new backdrop stays on the page.
  assert.equal(await page.locator(".scene-backdrop").count(), 1);
});

test("the old tram and its backdrop stay until the new picture is there", async () => {
  await openPage("/", { tram: "istanbul" });
  const letGo = await holdPictures("oslo");
  await getTramButton().click();
  await page.waitForTimeout(500);
  assert.deepEqual(await getShown(), ["istanbul/day-1", "istanbul/day-1"]);
  assert.equal(await page.evaluate(() => localStorage.getItem("tram")), "istanbul");
  letGo();
  await waitForShown(["oslo/day-1", "oslo/day-1"]);
});

test("with reduced motion the backdrop changes at once", async () => {
  await openPage("/", { tram: "istanbul", reducedMotion: "reduce" });
  await page.evaluate(() => {
    window.mostLayers = 0;
    (function look() {
      const count = document.querySelectorAll(".scene-backdrop").length;
      window.mostLayers = Math.max(window.mostLayers, count);
      requestAnimationFrame(look);
    })();
  });
  await getTramButton().click();
  await waitForShown(["oslo/day-1", "oslo/day-1"]);
  assert.equal(await page.evaluate(() => window.mostLayers), 1);
});

test("after a derail the next tram drives from the old land into its own, when that is there", async () => {
  await openPage("/play", { tram: "lisbon" });
  const letGo = await holdPictures("oslo");
  await getAnswer("bottom").click();
  const next = page.getByRole("button", { name: "Next dilemma" });
  await next.waitFor();
  await next.click();
  await next.click();
  await page.waitForTimeout(300);
  assert.ok(await page.getByText("First?").isVisible());
  letGo();
  await page.getByText("Second?").waitFor();
  assert.deepEqual(await getShown(), ["lisbon/day-1", "oslo/day-2"]);
  // Lisbon has its river at the edge, and Oslo has land there: a quay end closes the river.
  const joinEnd = page.locator(".scene-join-end");
  assert.equal(await joinEnd.count(), 1);
  assert.match(await joinEnd.evaluate((end) => getComputedStyle(end).backgroundImage), /water-end/);
});

test("a new game has the backdrop of its new tram", async () => {
  await openPage("/play", { tram: "lisbon" });
  await getAnswer("top").click();
  await page.getByRole("button", { name: "Next dilemma" }).click();
  await getAnswer("top").click();
  await page.getByRole("button", { name: "See your results" }).click();
  await page.getByRole("button", { name: "Play again", exact: true }).click();
  await page.getByRole("button", { name: "Delete and play again" }).click();
  await page.getByText("First?").waitFor();
  await waitForShown(["oslo/day-1", "oslo/day-1"]);
});

// How much the outer columns of two pictures differ on the average, for each color and for how solid they
// are, from 0 to 255. Only the columns where two tiles touch: the toys of a city stand right next to
// them. side: "left" or "right". rows: the pixel rows to compare, from and to. Runs in the page.
async function compareEdges({ urls, side, rows }) {
  const COLUMNS = 2;
  const readEdge = async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const x = side === "left" ? 0 : image.width - COLUMNS;
    const to = Math.min(rows[1], image.height);
    return [...context.getImageData(x, rows[0], COLUMNS, to - rows[0]).data];
  };
  const [first, second] = await Promise.all(urls.map(readEdge));
  const sum = first.reduce((total, value, index) => total + Math.abs(value - second[index]), 0);
  return sum / first.length;
}

// The water is busy, so the WebP of two tiles with the same water still differs this much there. Water
// a few rows higher, without its quay, or land differ more than 20.
const WATER_NOISE = 5;

const readPicture = (name, picture) => {
  const file = readFileSync(path.join(BACKDROPS_FOLDER, name, picture));
  return `data:image/webp;base64,${file.toString("base64")}`;
};

test("the outer edges of a city are those of the hills, and its water there is the same in every city, so any two tiles join", async () => {
  await openPage("/", { tram: "oslo" });
  const sizes = JSON.parse(readFileSync("client/src/assets/scene/sizes.json", "utf8"));
  const waterTop = Math.round(RIVER_TOP * sizes.pxPerUnit);
  const cities = readdirSync(BACKDROPS_FOLDER).filter((name) => name !== "hills");
  assert.ok(cities.includes("oslo"));
  // The first city tile with water at an edge, for each mode, as the one to compare the others with.
  const waterEdges = {};
  let waterCount = 0;
  for (const city of cities) {
    for (const picture of readdirSync(path.join(BACKDROPS_FOLDER, city))) {
      const [mode, number] = picture.replace(".webp", "").split("-");
      const { water } = sizes.backdrops[city][number - 1];
      for (const side of ["left", "right"]) {
        const url = readPicture(city, picture);
        const landRows = [0, water[side] ? waterTop : Infinity];
        const urls = [readPicture("hills", picture), url];
        const difference = await page.evaluate(compareEdges, { urls, side, rows: landRows });
        assert.ok(difference < 2, `${city}/${picture} ${side}: ${difference.toFixed(2)}`);
        if (!water[side]) continue;
        waterCount++;
        waterEdges[`${mode} ${side}`] ??= url;
        const waterUrls = [waterEdges[`${mode} ${side}`], url];
        const rows = [waterTop, Infinity];
        const waterDifference = await page.evaluate(compareEdges, { urls: waterUrls, side, rows });
        assert.ok(
          waterDifference < WATER_NOISE,
          `${city}/${picture} ${side} water: ${waterDifference.toFixed(2)}`,
        );
      }
    }
  }
  // Istanbul, Lisbon and Melbourne have water at both edges of all 3 tiles, by day and by night.
  assert.equal(waterCount, 3 * 3 * 2 * 2);
});
