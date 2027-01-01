// What lies behind the tracks: the place of the tram, and how it changes with the tram.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FAR_LIFT, SCENE_HEIGHT, TILE_WIDTH } from "../../client/src/components/scene/geometry.js";
import { getBackdrop } from "../../client/src/components/scene/land/backdrops.js";
import { waitForPictures } from "../../scripts/start-game.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE } from "../helpers/screens.js";
import { getAnswer, holdRequests } from "../helpers/steps.js";
import { openPage, origin, page } from "./player.js";

const getTramButton = () => page.getByRole("button", { name: "Change the trolley and the city" });

// The pictures on the stage, from left to right, such as ["town/day-1"]. The mirrored tile at the start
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

// What the stage shows by day when another place (tramBefore) lies before the one of tram, in the second question: the
// place before goes on into this tile, where the two blend.
async function checkMeeting(tramBefore, tram) {
  const [before, here] = [getBackdrop(tramBefore), getBackdrop(tram)];
  await waitForShown([`${before}/day-1`, `${before}/day-2`, `${here}/day-2`]);
  assert.equal(await page.locator(".scene-blend").count(), 1);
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
    page.backdrops = [];

    await page.goto(`${origin}/play`);
    await waitForPictures(page);
    await page.waitForLoadState("networkidle");
    assert.deepEqual(await getShown(), [`${picture}-1`, `${picture}-1`]);
    await getAnswer(page, "top").click();
    await page.getByRole("button", { name: "Next dilemma" }).click();
    await waitForShown([`${picture}-1`, `${picture}-2`]);
    assert.deepEqual(new Set(page.backdrops), new Set([`${picture}-1`, `${picture}-2`]));
    // The tiles of one painting go on into each other, so nothing blends.
    assert.equal(await page.locator(".scene-blend").count(), 0);
  });
}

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
  await checkMeeting("countryside", "oslo");
});

test("a new tram on a question gets the tile of that question, and joins the old city before it", async () => {
  await openPage("/play", { tram: "melbourne" });
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: "Next dilemma" }).click();
  await getTramButton().waitFor();
  assert.deepEqual(await getShown(), ["melbourne/day-1", "melbourne/day-2"]);
  page.backdrops = [];

  await getTramButton().click();
  // While the two change, only the new one blends into the place before it.
  const joins = await page.waitForFunction(
    () => {
      const layers = [...document.querySelectorAll(".is-fading > .scene-backdrop")];
      return (
        layers.length > 0 && layers.map((layer) => layer.querySelectorAll(".scene-blend").length)
      );
    },
    undefined,
    { polling: "raf" },
  );
  assert.deepEqual(await joins.jsonValue(), [0, 1]);
  await checkMeeting("melbourne", "countryside");
  assert.deepEqual(new Set(page.backdrops), new Set(["town/day-2"]));

  await getTramButton().click();
  await checkMeeting("melbourne", "istanbul");
});

test("the line over the scene names the place behind the trolley, and nothing moves for it", async () => {
  for (const viewport of [LAPTOP, PHONE, PHONE_ON_ITS_SIDE]) {
    await openPage("/play", { tram: "lisbon", viewport });
    const line = page.locator("main p", { hasText: /Dilemma \d of 2$/ });
    const number = line.getByText(/^Dilemma \d of 2$/);
    const scene = page.locator(".scene-box");
    const box = await scene.boundingBox();
    assert.equal(await line.innerText(), "Lisbon, Portugal · Dilemma 1 of 2");
    // The trolley derails, and another one takes over at the next question. Until then this is still Lisbon.
    await getAnswer(page, "bottom").click();
    const next = page.getByRole("button", { name: "Next dilemma" });
    await next.waitFor();
    assert.equal(await line.innerText(), "Lisbon, Portugal · Dilemma 1 of 2");
    await next.click();
    await page.getByText("Second?").waitFor();
    // On the way both places are in sight, and the page names neither.
    assert.equal((await line.innerText()).trim(), "Dilemma 2 of 2");
    assert.deepEqual(await scene.boundingBox(), box);
    const numberBox = await number.boundingBox();
    await page.getByText("Oslo, Norway").waitFor();
    assert.equal(await line.innerText(), "Oslo, Norway · Dilemma 2 of 2");
    assert.deepEqual(await number.boundingBox(), numberBox);
    assert.deepEqual(await scene.boundingBox(), box);
    await getTramButton().click();
    await page.getByText("Lisbon, Portugal").waitFor();
    assert.equal(await line.innerText(), "Lisbon, Portugal · Dilemma 2 of 2");
    await page.context().close();
  }
});

// The flag on the first tile of each city, in units of the tile (2172 x 272): its pole at the left, and its cloth.
const CLOTH = { width: 38, height: 27 };
const FLAGS = {
  istanbul: { left: 1075, top: 84 },
  oslo: { left: 691, top: 96 },
  lisbon: { left: 673, top: 37 },
  melbourne: { left: 647, top: 30 },
};

// The words of the line that a player sees, the scene, the sun and the flag, in px.
function getLineAndFlag(place) {
  return page.evaluate(
    ({ left, top, width, height, tileWidth }) => {
      const toBox = (element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      const words = document.createRange();
      words.selectNodeContents(document.querySelector("main p"));
      const tile = document.querySelector(".scene-tile:not(.is-mirrored)").getBoundingClientRect();
      const unit =
        document.querySelector(".scene-stage").getBoundingClientRect().width / (3 * tileWidth);
      const flag = { left: tile.left + left * unit, top: tile.top + top * unit };
      return {
        line: toBox(words),
        scene: toBox(document.querySelector(".scene-window")),
        sun: toBox(document.querySelector(".scene-sun")),
        flag: { ...flag, right: flag.left + width * unit, bottom: flag.top + height * unit },
      };
    },
    { ...place, ...CLOTH, tileWidth: TILE_WIDTH },
  );
}

// The share of each strong color in the cloth of the flag, in the picture of the first tile.
function getFlagColors(place) {
  return page.evaluate(
    async ({ left, top, width, height, tileWidth }) => {
      const tile = document.querySelector(".scene-tile:not(.is-mirrored)");
      const picture = new Image();
      picture.src = getComputedStyle(tile).backgroundImage.slice(5, -2);
      await picture.decode();
      const canvas = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
      canvas.drawImage(picture, 0, 0);
      // The picture also has the first 4 units of the next tile.
      const scale = picture.width / (tileWidth + 4);
      const box = [left + 4, top + 4, width - 6, height - 7].map((units) =>
        Math.round(units * scale),
      );
      const { data } = canvas.getImageData(...box);
      const count = { red: 0, blue: 0, green: 0 };
      for (let at = 0; at < data.length; at += 4) {
        const [red, green, blue] = data.subarray(at, at + 3);
        if (red > green + 60 && red > blue + 60) count.red += 4 / data.length;
        if (blue > red + 12 && blue > green + 8) count.blue += 4 / data.length;
        if (green > red + 15 && green > blue + 15) count.green += 4 / data.length;
      }
      return count;
    },
    { ...place, ...CLOTH, tileWidth: TILE_WIDTH },
  );
}

test("each city has the flag of its country in its painting", async () => {
  // The strong colors that take more than a tenth of the cloth.
  for (const [tram, colors] of Object.entries({
    istanbul: ["red"],
    oslo: ["red", "blue"],
    lisbon: ["red", "green"],
    melbourne: ["blue"],
  })) {
    await openPage("/play", { tram });
    const shares = await getFlagColors(FLAGS[tram]);
    const strong = Object.keys(shares).filter((color) => shares[color] > 0.1);
    assert.deepEqual(strong, colors, `${tram}: ${JSON.stringify(shares)}`);
    await page.context().close();
  }
});

test("the flag of a city stands under the line and off the sun on every screen", async () => {
  for (const [tram, place] of Object.entries(FLAGS)) {
    await openPage("/play", { tram });
    for (const [width, height] of [
      [1440, 900],
      [1280, 800],
      [2133, 1200],
      [390, 844],
      [320, 568],
      [844, 390],
      [667, 375],
    ]) {
      await page.setViewportSize({ width, height });
      const { line, scene, sun, flag } = await getLineAndFlag(place);
      const where = `${tram}, ${width} x ${height}`;
      // The city slides by under the line, so a flag beside it is not enough.
      assert.ok(flag.top >= line.bottom + 4, `${where}: ${flag.top - line.bottom} px of room`);
      assert.ok(flag.left > scene.left && flag.right < scene.right, `${where}: out of sight`);
      assert.ok(line.left >= scene.left && line.right <= scene.right, `${where}: a wide line`);
      const isOff = (box) =>
        box.left >= sun.right || box.top >= sun.bottom || box.bottom <= sun.top;
      assert.ok(isOff(flag), `${where}: the flag is on the sun`);
      assert.ok(isOff(line), `${where}: the line is on the sun`);
    }
    await page.context().close();
  }
});

test("after a change and a derail, the next question waits for the join with the new tram's land", async () => {
  await openPage("/play", { tram: "melbourne" });
  const letGo = await holdRequests(page, "**/oslo/day-2*");
  // The answer comes when the new tram is there, and the tram of the countryside derails.
  await getTramButton().click();
  await page.getByText("Old town · ").waitFor();
  await getAnswer(page, "bottom").click();
  await waitForShown(["town/day-1", "town/day-1", "town/day-2"]);
  const next = page.getByRole("button", { name: "Next dilemma" });
  await next.click();
  await page.waitForTimeout(400);
  assert.ok(await page.getByText("First?").isVisible());
  letGo();
  await page.getByText("Second?").waitFor();
  await checkMeeting("countryside", "oslo");
});

// With every tile painted plain red on a white page: the least red column of the window, as how white it is
// from 0 to 255. A gap between two tiles shows as a white line.
async function findGap() {
  await page.addStyleTag({
    content: `
      .scene-near, .scene-stage > .scene-drop { visibility: hidden !important; }
      .scene-window { background: #fff; mask-image: none !important; }
      .scene-tile { background-image: linear-gradient(#f00, #f00) !important; }`,
  });
  const picture = await page.locator(".scene-window").screenshot();
  // A row of the land, above the end of the meadow, as a share of the window.
  const row = await page.evaluate(() => {
    const view = document.querySelector(".scene-window").getBoundingClientRect();
    const tile = document.querySelector(".scene-tile").getBoundingClientRect();
    return (tile.top + tile.height * 0.7 - view.top) / view.height;
  });
  return page.evaluate(
    async ({ url, row }) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const context = new OffscreenCanvas(image.width, 1).getContext("2d");
      // Without the soft edges of the window itself.
      context.drawImage(image, 0, -Math.round(image.height * row));
      const { data } = context.getImageData(4, 0, image.width - 8, 1);
      return Math.max(...data.filter((_, index) => index % 4 === 1));
    },
    { url: `data:image/png;base64,${picture.toString("base64")}`, row },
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
    // The tram derailed, so two places blend here. Each layer is rounded to a whole step of 255, so the sum can be 1 off.
    assert.ok((await findGap()) <= 1, "in the next question");
  });
}

// Each place of the join on the pixels of the screen, also between two of them.
test("no line shows where two tiles of a painting meet, at many window widths", async () => {
  await openPage("/play", { tram: "istanbul", reducedMotion: "reduce" });
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: "Next dilemma" }).click();
  await page.getByText("Second?").waitFor();
  for (const [width, height] of [
    [360, 640],
    [390, 844],
    [844, 390],
    [1024, 768],
    [1111, 777],
    [1366, 768],
    [1440, 900],
    [1723, 931],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    for (const part of [0, 0.25, 0.5, 0.75]) {
      // The join comes to the middle of the window.
      await page.evaluate((part) => {
        const { left, width } = document.querySelector(".scene-window").getBoundingClientRect();
        const stage = document.querySelector(".scene-stage");
        stage.style.translate = "";
        const tile = document.querySelectorAll(".scene-tile")[1].getBoundingClientRect();
        stage.style.translate = `${Math.round(left + width / 2) + part - tile.left}px 0`;
      }, part);
      assert.equal(await findGap(), 0, `${width} x ${height}, ${part} of a pixel`);
    }
  }
});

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
