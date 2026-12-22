// Check what lies behind the tracks in the built game in Chrome: the city of the tram with its border, and
// how it changes with the tram. It uses a database in memory.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { after, afterEach, before, test } from "node:test";
import {
  BORDER_FOOT,
  BORDER_ROWS,
  FAR_LIFT,
  SCENE_HEIGHT,
} from "../../client/src/components/scene/geometry.js";
import { RIVER_TOP } from "../art/cities.js";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  waitForPictures,
} from "../start-game.js";

const BACKDROPS_FOLDER = "client/src/assets/scene/backdrops";
const BORDERS_FOLDER = "client/src/assets/scene/borders";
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

// The page for a player with this tram. page.backdrops, page.borders: the backdrop and border pictures that
// it asked for.
async function openPage(
  path,
  { tram, theme = "light", reducedMotion, viewport = LAPTOP, deviceScaleFactor = 1 } = {},
) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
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
  page.borders = [];
  page.on("request", (request) => {
    const [, folder, picture] =
      request.url().match(/\/(backdrops|borders)\/([a-z]+\/[a-z]+(?:-\d)?)/) ?? [];
    if (picture) {
      page[folder].push(picture);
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

// Holds back the pictures of a folder in assets/scene/ until the test calls the function that comes back.
async function holdPictures(folder) {
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await page.route(`**/${folder}/**`, async (route) => {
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
    // Its border loads with it, the same one for every tile.
    assert.deepEqual(new Set(page.borders), new Set([picture]));
    page.backdrops = [];

    await page.goto(`${origin}/play`);
    await waitForPictures(page);
    await page.waitForLoadState("networkidle");
    assert.deepEqual(await getShown(), [`${picture}-1`, `${picture}-1`]);
    await getAnswer("top").click();
    await page.getByRole("button", { name: "Next dilemma" }).click();
    await waitForShown([`${picture}-1`, `${picture}-2`]);
    assert.deepEqual(new Set(page.backdrops), new Set([`${picture}-1`, `${picture}-2`]));
    // The tiles of one city join, so no quay end or pillar lies over the join.
    assert.equal(await page.locator(".scene-join-end").count(), 0);
    assert.equal(await page.locator(".scene-border-pillar").count(), 0);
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
  const letGo = await holdPictures("backdrops/oslo");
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
  await openPage("/play", { tram: "countryside" });
  const letGo = await holdPictures("backdrops/oslo");
  await getAnswer("bottom").click();
  const next = page.getByRole("button", { name: "Next dilemma" });
  await next.waitFor();
  await next.click();
  await next.click();
  await page.waitForTimeout(300);
  assert.ok(await page.getByText("First?").isVisible());
  letGo();
  await page.getByText("Second?").waitFor();
  assert.deepEqual(await getShown(), ["hills/day-1", "oslo/day-2"]);
  // Oslo has its river at the edge, and the hills have land there: a quay end closes the river.
  const joinEnd = page.locator(".scene-join-end");
  assert.equal(await joinEnd.count(), 1);
  assert.match(await joinEnd.evaluate((end) => getComputedStyle(end).backgroundImage), /water-end/);
  // Their borders differ, so a pillar stands on the join, with its foot on the foot of the borders.
  const pillar = page.locator(".scene-border-pillar");
  assert.equal(await pillar.count(), 1);
  const { footRow, middle } = await pillar.evaluate((element, sceneHeight) => {
    const stage = document.querySelector(".scene-stage").getBoundingClientRect();
    const tile = document.querySelectorAll(".scene-tile")[1].getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const unit = stage.height / sceneHeight;
    return {
      footRow: (box.bottom - tile.top) / unit,
      middle: (box.left + box.right) / 2 - tile.left,
    };
  }, SCENE_HEIGHT);
  assert.ok(Math.abs(middle) < 1, `the pillar is ${middle} px off the join`);
  assert.ok(
    footRow > BORDER_FOOT && footRow < BORDER_ROWS[1],
    `its picture ends at row ${footRow}`,
  );
});

test("a new tram on a question gets the tile of that question, and joins the old city before it", async () => {
  await openPage("/play", { tram: "melbourne" });
  await getAnswer("top").click();
  await page.getByRole("button", { name: "Next dilemma" }).click();
  await getTramButton().waitFor();
  assert.deepEqual(await getShown(), ["melbourne/day-1", "melbourne/day-2"]);
  page.backdrops = [];

  const joinEnd = page.locator(".scene-join-end");
  const pillar = page.locator(".scene-border-pillar");
  await getTramButton().click();
  // While the two blend, only the new one has the quay end that closes the river, and the pillar.
  const joins = await page.waitForFunction(
    () => {
      const layers = [...document.querySelectorAll(".is-blending > .scene-backdrop")];
      return (
        layers.length > 0 &&
        layers.map(
          (layer) => layer.querySelectorAll(".scene-join-end, .scene-border-pillar").length,
        )
      );
    },
    undefined,
    { polling: "raf" },
  );
  assert.deepEqual(await joins.jsonValue(), [0, 2]);
  await waitForShown(["melbourne/day-1", "hills/day-2"]);
  assert.deepEqual([await joinEnd.count(), await pillar.count()], [1, 1]);
  assert.deepEqual(new Set(page.backdrops), new Set(["hills/day-2"]));

  // The river runs on from Melbourne to Istanbul, so only the pillar stays.
  await page.waitForTimeout(1200);
  await getTramButton().click();
  await waitForShown(["melbourne/day-1", "istanbul/day-2"]);
  assert.deepEqual([await joinEnd.count(), await pillar.count()], [0, 1]);
});

test("after a change and a derail, the next question waits for the join with the new tram's land", async () => {
  await openPage("/play", { tram: "melbourne" });
  const letGo = await holdPictures("water-end");
  // The answer comes while the tram of Melbourne still backs out, and the one of the countryside derails.
  await getTramButton().click();
  await getAnswer("bottom").click();
  await waitForShown(["hills/day-1", "hills/day-1", "hills/day-2"]);
  const next = page.getByRole("button", { name: "Next dilemma" });
  await next.click();
  await page.waitForTimeout(400);
  assert.ok(await page.getByText("First?").isVisible());
  letGo();
  await page.getByText("Second?").waitFor();
  assert.deepEqual(await getShown(), ["hills/day-1", "oslo/day-2"]);
  assert.equal(await page.locator(".scene-join-end").count(), 1);
});

// With every tile painted plain red on a white page: the least red column of the window, as how white it is
// from 0 to 255. A gap between two tiles shows as a white line.
async function findGap() {
  await page.addStyleTag({
    content: `
      .scene-near, .scene-stage > .scene-drop { visibility: hidden !important; }
      .scene-window { background: #fff; mask-image: none !important; }
      .scene-tile {
        background-image: linear-gradient(#f00, #f00), linear-gradient(#f00, #f00) !important;
      }`,
  });
  const picture = await page.locator(".scene-window").screenshot();
  return page.evaluate(
    async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const context = new OffscreenCanvas(image.width, 1).getContext("2d");
      // A row of the land, above the border, without the soft edges of the window itself.
      context.drawImage(image, 0, -Math.round(image.height * 0.12));
      const { data } = context.getImageData(4, 0, image.width - 8, 1);
      return Math.max(...data.filter((_, index) => index % 4 === 1));
    },
    `data:image/png;base64,${picture.toString("base64")}`,
  );
}

// Small scenes, where a unit is less than a pixel.
for (const { viewport, deviceScaleFactor } of [
  { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 },
  { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
]) {
  const size = `${viewport.width} x ${viewport.height} at ${deviceScaleFactor}x`;
  test(`no line shows where two tiles meet, ${size}`, async () => {
    await openPage("/play", {
      tram: "lisbon",
      reducedMotion: "reduce",
      viewport,
      deviceScaleFactor,
    });
    await getAnswer("bottom").click();
    const next = page.getByRole("button", { name: "Next dilemma" });
    await next.waitFor();
    assert.equal(await findGap(), 0, "after a pull");
    await next.click();
    await page.getByText("Second?").waitFor();
    assert.equal(await findGap(), 0, "in the next question");
  });
}

// Where the waves of the grass lie in the window, in shares of their size, from 0 to 1.
function getWavePlace() {
  const ground = document.querySelector(".scene-ground");
  const { left, top } = ground.getBoundingClientRect();
  const style = getComputedStyle(ground);
  const [x, y] = style.backgroundPosition.split(" ").map(parseFloat);
  const [width, height] = style.backgroundSize.split(",")[1].trim().split(" ").map(parseFloat);
  const toShare = (value) => ((value % 1) + 1) % 1;
  return [toShare((left + x) / width), toShare((top + y) / height)];
}

for (const side of ["top", "bottom"]) {
  test(`the grass does not jump when the drive on starts, after an answer on the ${side} track`, async () => {
    await openPage("/play", { tram: "lisbon" });
    await getAnswer(side).click();
    const next = page.getByRole("button", { name: "Next dilemma" });
    await next.waitFor();
    // The camera is at rest.
    await page.waitForTimeout(3000);
    const before = await page.evaluate(getWavePlace);
    await next.evaluate(async (button) => {
      button.click();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      // Back to the first moment of the drive on.
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = 0;
      }
    });
    const after = await page.evaluate(getWavePlace);
    after.forEach((share, index) => {
      const moved = Math.abs(share - before[index]);
      assert.ok(Math.min(moved, 1 - moved) < 0.002, `from ${before} to ${after}`);
    });
  });
}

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
  // The 4 cities have water at both edges of all 3 tiles, by day and by night.
  assert.equal(waterCount, 4 * 3 * 2 * 2);
});

// Runs in the page. For the border picture of a place, which every tile repeats: the columns with no solid
// paint just above the foot (a gap), and for the join of two tiles, where its end meets its start: how much
// the two columns at the join differ, against how much two columns next to each other differ in 90 of 100
// places inside the picture (usual) and right beside the join (beside), and the top row of the paint on both
// sides of the join. A join that falls on the edge of a stone differs more than most columns, but no more
// than the columns beside it: a seam differs more than both. footShare: where the foot lies, as a share of
// the height of the picture.
async function checkBorder({ url, footShare }) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { width, height } = image;
  const context = new OffscreenCanvas(width, height).getContext("2d");
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  const footY = Math.round(height * footShare);
  const at = (x, y) => (y * width + x) * 4;
  const differ = (xa, xb) => {
    let sum = 0;
    for (let y = 0; y < height; y++) {
      for (let channel = 0; channel < 4; channel++) {
        sum += Math.abs(data[at(xa, y) + channel] - data[at(xb, y) + channel]);
      }
    }
    return sum / (height * 4);
  };
  const getTop = (x) => {
    for (let y = 0; y < height; y++) if (data[at(x, y) + 3] > 128) return y;
    return height;
  };
  let gaps = 0;
  for (let x = 0; x < width; x++) {
    let isSolid = false;
    for (let y = footY - 8; y < footY; y++) isSolid ||= data[at(x, y) + 3] > 200;
    if (!isSolid) gaps++;
  }
  const neighbors = [];
  for (let x = 0; x < width - 1; x++) neighbors.push(differ(x, x + 1));
  neighbors.sort((a, b) => a - b);
  return {
    gaps,
    join: differ(width - 1, 0),
    usual: neighbors[Math.floor(neighbors.length * 0.9)],
    beside: (differ(width - 2, width - 1) + differ(0, 1)) / 2,
    tops: [getTop(width - 1), getTop(0)],
  };
}

test("the border of each place runs along every tile with no gap, and on over each join with no seam or step", async () => {
  await openPage("/", { tram: "oslo" });
  const footShare = (BORDER_FOOT - BORDER_ROWS[0]) / (BORDER_ROWS[1] - BORDER_ROWS[0]);
  for (const backdrop of readdirSync(BACKDROPS_FOLDER)) {
    for (const mode of ["day", "night"]) {
      const file = readFileSync(path.join(BORDERS_FOLDER, backdrop, `${mode}.webp`));
      const url = `data:image/webp;base64,${file.toString("base64")}`;
      const { gaps, join, usual, beside, tops } = await page.evaluate(checkBorder, {
        url,
        footShare,
      });
      const where = `${backdrop} ${mode}`;
      assert.equal(gaps, 0, `${where}: ${gaps} columns without the border`);
      const most = Math.max(usual, beside);
      assert.ok(join <= most, `${where} at a join: ${join.toFixed(1)} > ${most.toFixed(1)}`);
      assert.ok(Math.abs(tops[0] - tops[1]) <= 3, `${where} at a join: tops ${tops}`);
    }
  }
});
