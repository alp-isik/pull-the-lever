// What lies behind the tracks: the city of the tram with its border, and how it changes with the tram.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BORDER_FOOT,
  BORDER_ROWS,
  FAR_LIFT,
  SCENE_HEIGHT,
} from "../../client/src/components/scene/geometry.js";
import { waitForPictures } from "../../scripts/start-game.js";
import { getAnswer, holdRequests } from "../helpers/steps.js";
import { openPage, origin, page } from "./player.js";

const getTramButton = () => page.getByRole("button", { name: "Change the trolley and the city" });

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
    await getAnswer(page, "top").click();
    await page.getByRole("button", { name: "Next dilemma" }).click();
    await waitForShown([`${picture}-1`, `${picture}-2`]);
    assert.deepEqual(new Set(page.backdrops), new Set([`${picture}-1`, `${picture}-2`]));
    // The tiles of one city join, so no quay end or pillar lies over the join.
    assert.equal(await page.locator(".scene-join-end").count(), 0);
    assert.equal(await page.locator(".scene-border-pillar").count(), 0);
  });
}

// The tram can change again when the player is back at the lever.
const waitForPlayer = () => page.waitForFunction(() => !document.querySelector(".scene-rider"));

test("a ride changes the backdrop with it", async () => {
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

  await waitForPlayer();
  await getTramButton().click();
  await waitForShown(["lisbon/day-1", "lisbon/day-1"]);
  // After the blend only the new backdrop stays on the page.
  assert.equal(await page.locator(".scene-backdrop").count(), 1);
});

test("the old tram and its backdrop stay until the new picture is there", async () => {
  await openPage("/", { tram: "istanbul" });
  const letGo = await holdRequests(page, "**/backdrops/oslo/**");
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
  const letGo = await holdRequests(page, "**/backdrops/oslo/**");
  await getAnswer(page, "bottom").click();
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
  await getAnswer(page, "top").click();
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
  await waitForPlayer();
  await getTramButton().click();
  await waitForShown(["melbourne/day-1", "istanbul/day-2"]);
  assert.deepEqual([await joinEnd.count(), await pillar.count()], [0, 1]);
});

test("after a change and a derail, the next question waits for the join with the new tram's land", async () => {
  await openPage("/play", { tram: "melbourne" });
  const letGo = await holdRequests(page, "**/water-end/**");
  // The answer comes as soon as the player is back, and the tram of the countryside derails.
  await getTramButton().click();
  // Before the ride starts, an answer would go with the old tram.
  await page.locator(".scene-rider").waitFor({ state: "attached" });
  await waitForPlayer();
  await getAnswer(page, "bottom").click();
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
    await getAnswer(page, "bottom").click();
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
    await getAnswer(page, side).click();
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
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: "Next dilemma" }).click();
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: "See your verdict" }).click();
  await page.getByRole("button", { name: "Play again", exact: true }).click();
  await page.getByRole("button", { name: "Delete and play again" }).click();
  await page.getByText("First?").waitFor();
  await waitForShown(["oslo/day-1", "oslo/day-1"]);
});
