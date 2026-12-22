// The pictures of the backdrops: any two tiles join, and the border runs on over each join.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { BORDER_FOOT, BORDER_ROWS } from "../../client/src/components/scene/geometry.js";
import { RIVER_TOP } from "../../scripts/art/backdrops/cities.js";
import { openPage, page } from "./player.js";

const BACKDROPS_FOLDER = "client/src/assets/scene/backdrops";
const BORDERS_FOLDER = "client/src/assets/scene/borders";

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
