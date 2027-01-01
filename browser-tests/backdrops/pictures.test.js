// The paintings behind the tracks: the tiles of each one join in a circle.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { PAINTING_OVERLAP, TILE_WIDTH } from "../../client/src/components/scene/geometry.js";
import { openPage, page } from "./player.js";

const BACKDROPS_FOLDER = "client/src/assets/scene/backdrops";

const readPicture = (place, picture) => {
  const file = readFileSync(path.join(BACKDROPS_FOLDER, place, picture));
  return `data:image/webp;base64,${file.toString("base64")}`;
};

// Runs in the page. How much the end of a tile differs from the start of the next one on the average, from
// 0 to 255, and the size of both. overlap: how wide the end is, as a share of the tile.
async function comparePaintedJoin({ urls, overlap }) {
  const [tile, next] = await Promise.all(
    urls.map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    }),
  );
  const more = Math.round((tile.width * overlap) / (1 + overlap));
  const read = (image, x) => {
    const context = new OffscreenCanvas(more, image.height).getContext("2d");
    context.fillRect(0, 0, more, image.height);
    context.drawImage(image, -x, 0);
    return context.getImageData(0, 0, more, image.height).data;
  };
  const [end, start] = [read(tile, tile.width - more), read(next, 0)];
  const sum = end.reduce((total, value, index) => total + Math.abs(value - start[index]), 0);
  return { difference: sum / end.length, sizes: [tile, next].map((t) => [t.width, t.height]) };
}

test("the end of each tile shows the start of the next one, in a circle", async () => {
  await openPage("/", { tram: "oslo" });
  for (const place of readdirSync(BACKDROPS_FOLDER)) {
    for (const mode of ["day", "night"]) {
      for (const [number, next] of [
        [1, 2],
        [2, 3],
        [3, 1],
      ]) {
        const urls = [number, next].map((tile) => readPicture(place, `${mode}-${tile}.webp`));
        const overlap = PAINTING_OVERLAP / TILE_WIDTH;
        const { difference, sizes } = await page.evaluate(comparePaintedJoin, { urls, overlap });
        const where = `${place} ${mode}-${number}`;
        assert.ok(difference < 4, `${where}: ${difference.toFixed(2)}`);
        assert.deepEqual(sizes[0], sizes[1], where);
      }
    }
  }
});
