// Makes the border between a backdrop and the grass band above the top track (BORDERS in cities.js): a
// quay along the river of a city, and a dry stone wall in the hills, by day and by night. Each look is a
// painted strip that repeats a whole number of times across a tile, so the border runs on over every join
// of two tiles with no seam. Also the stone pillar that stands on the join of two tiles with different
// borders, after a derail. cut-backdrops.js runs it. The pixel work runs in the browser.
import {
  BORDER_FOOT,
  BORDER_ROWS,
  TILE_WIDTH,
} from "../../../client/src/components/scene/geometry.js";
import { BORDER_AIR, LAND_PAINTS, NIGHT_LAND, TOY_SHADOW } from "../palette.js";
import {
  BORDER_PILLAR,
  BORDER_PX_PER_UNIT,
  BORDER_QUALITY,
  BORDER_SEAM,
  BORDER_STRIPS,
} from "../sheet-map/backdrops.js";
import { helpers, readSheet } from "../tools/sheet-tools.js";
import { BORDERS } from "./cities.js";

// How many times a strip repeats across a tile.
function getRepeat({ rows, period, height }) {
  return Math.round(TILE_WIDTH / ((period * height) / (rows[1] - rows[0])));
}

// The room around the pillar in its picture, in scene units: for its shadow on the grass.
const PILLAR_MARGIN = { side: 5, top: 2, bottom: 5 };

// Runs in the browser. Draws the border of a whole tile from its painted strip, by day and by night, and
// returns both as WebP. strip: with the address of its sheet (url) and how many times it repeats across a
// tile (count).
async function drawBorder({
  strip,
  tileWidth,
  rows,
  foot,
  pxPerUnit,
  seam,
  landPaints,
  nightLand,
  shadow,
  air,
  quality,
  helpers,
}) {
  const { drawInAir, load, keyGreen, resize, repaint, turnLightOff, toWebp } = new Function(
    `return (${helpers})()`,
  )();

  // One period of a strip, whose end runs on into its start. Two periods meet along the path from top
  // to bottom where the strip after the period and its start agree best (image quilting): left of the
  // path, a row keeps the strip after the period.
  function cutPeriod(data, width, rowCount, start, period) {
    const pick = (x, y, channel) => data[(y * width + x) * 4 + channel];
    const cost = new Float64Array(rowCount * seam);
    for (let y = 0; y < rowCount; y++) {
      for (let i = 0; i < seam; i++) {
        let difference = 0;
        for (let channel = 0; channel < 4; channel++) {
          const weight = (x) => (channel === 3 ? 255 : pick(x, y, 3));
          const after = (pick(start + period + i, y, channel) * weight(start + period + i)) / 255;
          const first = (pick(start + i, y, channel) * weight(start + i)) / 255;
          difference += Math.abs(after - first);
        }
        cost[y * seam + i] = difference;
      }
    }
    // The cheapest path, one column per row, that moves at most one column from row to row.
    const total = cost.slice();
    const from = new Int32Array(rowCount * seam);
    for (let y = 1; y < rowCount; y++) {
      for (let i = 0; i < seam; i++) {
        let best = i;
        for (const j of [i - 1, i + 1]) {
          if (j >= 0 && j < seam && total[(y - 1) * seam + j] < total[(y - 1) * seam + best])
            best = j;
        }
        from[y * seam + i] = best;
        total[y * seam + i] += total[(y - 1) * seam + best];
      }
    }
    const path = new Int32Array(rowCount);
    const lastRow = total.subarray((rowCount - 1) * seam);
    path[rowCount - 1] = lastRow.indexOf(Math.min(...lastRow));
    for (let y = rowCount - 1; y > 0; y--) path[y - 1] = from[y * seam + path[y]];

    const piece = new ImageData(period, rowCount);
    for (let y = 0; y < rowCount; y++) {
      for (let i = 0; i < period; i++) {
        const x = i < path[y] ? start + period + i : start + i;
        const at = (y * width + x) * 4;
        piece.data.set(data.subarray(at, at + 4), (y * period + i) * 4);
      }
    }
    return piece;
  }

  // The strip repeated across a whole tile, at its height, with the grass in it painted as the land.
  async function makeBand({ url, rows: [top, bottom], start, period, height, count }) {
    const { canvas: keyed, width } = keyGreen(await load(url), false);
    const rowCount = bottom - top;
    const { data } = keyed.getContext("2d").getImageData(0, top, width, rowCount);
    const piece = new OffscreenCanvas(period, rowCount);
    piece.getContext("2d").putImageData(cutPeriod(data, width, rowCount, start, period), 0, 0);
    // One more period on each side, cut off after the resize: else the resize sees nothing past the
    // edges, and the last column of a tile does not run on into the first column of the next.
    const long = new OffscreenCanvas(period * (count + 2), rowCount);
    for (let index = 0; index < count + 2; index++) {
      long.getContext("2d").drawImage(piece, index * period, 0);
    }
    const bandWidth = tileWidth * pxPerUnit;
    const bandHeight = Math.round(height * pxPerUnit);
    const padded = resize(long, Math.round((bandWidth * (count + 2)) / count), bandHeight);
    const band = new OffscreenCanvas(bandWidth, bandHeight);
    const offset = Math.round(bandWidth / count);
    const context = band.getContext("2d");
    context.drawImage(padded, offset, 0, bandWidth, bandHeight, 0, 0, bandWidth, bandHeight);
    const pixels = band.getContext("2d").getImageData(0, 0, band.width, band.height).data;
    repaint({ canvas: band, pixels, width: band.width, height: band.height }, landPaints);
    return band;
  }

  const band = await makeBand(strip);
  const width = tileWidth * pxPerUnit;
  const height = (rows[1] - rows[0]) * pxPerUnit;
  const footY = (foot - rows[0]) * pxPerUnit;
  const day = new OffscreenCanvas(width, height);
  const context = day.getContext("2d");
  // The soft shadow on the grass, past both edges, so it is as dark at the edges as in the middle.
  context.save();
  context.filter = `blur(${shadow.blur * pxPerUnit}px)`;
  context.fillStyle = shadow.color;
  context.fillRect(-20 * pxPerUnit, footY - 5 * pxPerUnit, width + 40 * pxPerUnit, 7 * pxPerUnit);
  context.restore();
  context.drawImage(band, 0, footY - band.height);
  const night = new OffscreenCanvas(width, height);
  const { data } = context.getImageData(0, 0, width, height);
  turnLightOff({ canvas: night, pixels: data, width, height }, nightLand);
  return {
    day: await toWebp(drawInAir(day, air.day), quality),
    night: await toWebp(drawInAir(night, air.night), quality),
  };
}

// Makes the border picture of a backdrop, by day and by night, and gives it to saveImage(name, base64). All
// tiles of the backdrop share it.
export async function cutBorder(page, saveImage, backdrop) {
  const strip = BORDER_STRIPS[BORDERS[backdrop]];
  const modes = await page.evaluate(drawBorder, {
    strip: { ...strip, url: readSheet(strip.sheet), count: getRepeat(strip) },
    tileWidth: TILE_WIDTH,
    rows: BORDER_ROWS,
    foot: BORDER_FOOT,
    pxPerUnit: BORDER_PX_PER_UNIT,
    seam: BORDER_SEAM,
    landPaints: LAND_PAINTS,
    nightLand: NIGHT_LAND,
    shadow: TOY_SHADOW,
    air: BORDER_AIR,
    quality: BORDER_QUALITY,
    helpers,
  });
  for (const [mode, base64] of Object.entries(modes)) {
    saveImage(`borders/${backdrop}/${mode}`, base64);
  }
}

// Runs in the browser. The pillar at its size with its shadow on the grass, by day and by night, as WebP.
async function drawPillar({
  url,
  box,
  height,
  margin,
  pxPerUnit,
  landPaints,
  nightLand,
  shadow,
  air,
  quality,
  helpers,
}) {
  const { drawInAir, load, keyGreen, resize, repaint, turnLightOff, toWebp } = new Function(
    `return (${helpers})()`,
  )();
  const { canvas: keyed } = keyGreen(await load(url), false);
  const crop = new OffscreenCanvas(box.right - box.left, box.bottom - box.top);
  crop.getContext("2d").drawImage(keyed, -box.left, -box.top);
  const pillarHeight = Math.round(height * pxPerUnit);
  const pillarWidth = Math.round((crop.width * pillarHeight) / crop.height);
  const pillar = resize(crop, pillarWidth, pillarHeight);
  const pixels = pillar.getContext("2d").getImageData(0, 0, pillarWidth, pillarHeight).data;
  repaint({ canvas: pillar, pixels, width: pillarWidth, height: pillarHeight }, landPaints);

  const [side, top, bottom] = [margin.side, margin.top, margin.bottom].map(
    (units) => units * pxPerUnit,
  );
  const day = new OffscreenCanvas(pillarWidth + 2 * side, top + pillarHeight + bottom);
  const context = day.getContext("2d");
  const footY = top + pillarHeight;
  context.save();
  context.filter = `blur(${shadow.blur * pxPerUnit}px)`;
  context.fillStyle = shadow.color;
  context.fillRect(side, footY - 4 * pxPerUnit, pillarWidth, 6 * pxPerUnit);
  context.restore();
  context.drawImage(pillar, side, top);
  const { width, height: pictureHeight } = day;
  const night = new OffscreenCanvas(width, pictureHeight);
  const { data } = context.getImageData(0, 0, width, pictureHeight);
  turnLightOff({ canvas: night, pixels: data, width, height: pictureHeight }, nightLand);
  return {
    day: await toWebp(drawInAir(day, air.day), quality),
    night: await toWebp(drawInAir(night, air.night), quality),
    size: { width: width / pxPerUnit, height: pictureHeight / pxPerUnit, foot: footY / pxPerUnit },
  };
}

// Makes the pillar for the join of two tiles with different borders, gives it to saveImage, and returns its
// size in scene units: width, height, and foot, the row of its foot from its top.
export async function cutBorderPillar(page, saveImage) {
  const { day, night, size } = await page.evaluate(drawPillar, {
    ...BORDER_PILLAR,
    url: readSheet(BORDER_PILLAR.sheet),
    margin: PILLAR_MARGIN,
    pxPerUnit: BORDER_PX_PER_UNIT,
    landPaints: LAND_PAINTS,
    nightLand: NIGHT_LAND,
    shadow: TOY_SHADOW,
    air: BORDER_AIR,
    quality: BORDER_QUALITY,
    helpers,
  });
  saveImage("borders/pillar/day", day);
  saveImage("borders/pillar/night", night);
  return size;
}
