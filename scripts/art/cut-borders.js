// Makes the border between a backdrop and the grass band above the top track (BORDERS in cities.js): a
// quay along the water at the front of a tile, and a lower wall or kerb on land, by day and by night. Each
// look is a painted strip that repeats a whole number of times across a tile, so the border runs on over
// every join of two tiles with no seam. A quay that ends inside a tile ends on a whole block, and the land
// border starts behind that block, a step lower. Also the stone pillar that stands on the join of two
// tiles with different borders, after a derail. cut-backdrops.js runs it. The pixel work runs in the
// browser.
import {
  BORDER_FOOT,
  BORDER_ROWS,
  TILE_WIDTH,
} from "../../client/src/components/scene/geometry.js";
import { BORDERS } from "./cities.js";
import { BORDER_AIR, LAND_PAINTS, NIGHT_LAND, TOY_SHADOW } from "./palette.js";
import {
  BORDER_PILLAR,
  BORDER_PX_PER_UNIT,
  BORDER_QUALITY,
  BORDER_SEAM,
  BORDER_STRIPS,
} from "./sheet-map.js";
import { helpers, readSheet } from "./sheet-tools.js";

// How far the land border reaches in under the end block of a quay, in scene units, so its cut end is
// hidden. The end block is about 23 units wide.
const TUCK = 6;

// How many times a strip repeats across a tile, and the width of one repeat in scene units.
function getRepeat({ rows, period, height }) {
  const units = (period * height) / (rows[1] - rows[0]);
  const count = Math.round(TILE_WIDTH / units);
  return { count, width: TILE_WIDTH / count };
}

// Where a strip may end on a whole block, across a tile, in scene units.
function getCuts(strip) {
  const { count, width } = getRepeat(strip);
  return Array.from({ length: count }, (_, index) =>
    strip.cuts.map((cut) => index * width + ((cut - strip.start) * width) / strip.period),
  ).flat();
}

// The room around the pillar in its picture, in scene units: for its shadow on the grass.
const PILLAR_MARGIN = { side: 5, top: 2, bottom: 5 };

// The spans of a tile's water, with its shores, as [left, right] in scene units. toys: the toys of the
// tile (layOutCity in city-layout.js), or none for the hills.
function getWaterSpans(toys) {
  const spans = toys
    .filter(({ kind }) => kind === "water" || kind === "shore")
    .map(({ left, right }) => [left, right])
    .sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [left, right] of spans) {
    const last = merged.at(-1);
    if (last && left <= last[1]) {
      last[1] = Math.max(last[1], right);
    } else {
      merged.push([left, right]);
    }
  }
  return merged;
}

// A quay that ends inside the tile ends on the next whole block outside its water.
function snapToBlocks([left, right], name) {
  if (left === 0 && right === TILE_WIDTH) return [left, right];
  const cuts = getCuts(BORDER_STRIPS[name]);
  const start = left > 0 ? cuts.findLast((cut) => cut <= left) : 0;
  const end = right < TILE_WIDTH ? cuts.find((cut) => cut >= right) : TILE_WIDTH;
  if (start === undefined || end === undefined) {
    throw new Error(`The ${name} has no whole block to end on near ${left} to ${right}.`);
  }
  return [start, end];
}

// What one tile's border draws, in order: the land first, then the quays over it. Each part is a strip
// from x to x, in scene units.
function planTile(backdrop, toys) {
  const { water: waterStrip, land: landStrip } = BORDERS[backdrop];
  const waterSpans = getWaterSpans(toys);
  if (waterSpans.length > 0 && !waterStrip) {
    throw new Error(`The ${backdrop} backdrop has water, but no quay for it.`);
  }
  const quays = waterSpans.map((span) => snapToBlocks(span, waterStrip));
  const lands = [];
  let landFrom = 0;
  for (const [left, right] of quays) {
    if (left > 0) lands.push([landFrom, left + TUCK]);
    landFrom = right < TILE_WIDTH ? right - TUCK : null;
  }
  if (landFrom !== null) lands.push([landFrom, TILE_WIDTH]);
  if (lands.length > 0 && !landStrip) {
    throw new Error(`The ${backdrop} backdrop has land, but no border for it.`);
  }
  return [
    ...lands.map(([from, to]) => ({ strip: landStrip, from, to })),
    ...quays.map(([from, to]) => ({ strip: waterStrip, from, to })),
  ];
}

// Runs in the browser. Draws each picture of a border from its parts, by day and by night, and returns
// them as WebP. strips: each strip that a part uses, with its sheet and how many times it repeats across
// a tile (count).
async function drawBorders({
  strips,
  pictures,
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

  const bands = {};
  for (const [name, strip] of Object.entries(strips)) bands[name] = await makeBand(strip);

  const width = tileWidth * pxPerUnit;
  const height = (rows[1] - rows[0]) * pxPerUnit;
  const footY = (foot - rows[0]) * pxPerUnit;
  const results = [];
  for (const parts of pictures) {
    const day = new OffscreenCanvas(width, height);
    const context = day.getContext("2d");
    // The soft shadow on the grass, past both edges, so it is as dark at the edges as in the middle.
    context.save();
    context.filter = `blur(${shadow.blur * pxPerUnit}px)`;
    context.fillStyle = shadow.color;
    context.fillRect(-20 * pxPerUnit, footY - 5 * pxPerUnit, width + 40 * pxPerUnit, 7 * pxPerUnit);
    context.restore();
    for (const { strip, from, to } of parts) {
      const band = bands[strip];
      const [left, right] = [from, to].map((x) => Math.round(x * pxPerUnit));
      const bandTop = footY - band.height;
      context.drawImage(
        band,
        left,
        0,
        right - left,
        band.height,
        left,
        bandTop,
        right - left,
        band.height,
      );
    }
    const night = new OffscreenCanvas(width, height);
    const { data } = context.getImageData(0, 0, width, height);
    turnLightOff({ canvas: night, pixels: data, width, height }, nightLand);
    results.push({
      day: await toWebp(drawInAir(day, air.day), quality),
      night: await toWebp(drawInAir(night, air.night), quality),
    });
  }
  return results;
}

// Makes the border pictures of a backdrop, gives them to saveImage(name, base64), and returns the number
// of the picture of each tile. Tiles with the same border share one picture. tiles: the toys of each tile
// (layOutCity in city-layout.js), or none for the hills.
export async function cutBorders(page, saveImage, backdrop, tiles) {
  const plans = tiles.map((toys) => planTile(backdrop, toys));
  const keys = [...new Set(plans.map((parts) => JSON.stringify(parts)))];
  const pictures = keys.map((key) => JSON.parse(key));
  const names = new Set(pictures.flat().map(({ strip }) => strip));
  const strips = Object.fromEntries(
    [...names].map((name) => {
      const strip = BORDER_STRIPS[name];
      return [name, { ...strip, url: readSheet(strip.sheet), count: getRepeat(strip).count }];
    }),
  );
  const results = await page.evaluate(drawBorders, {
    strips,
    pictures,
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
  results.forEach((modes, index) => {
    for (const [mode, base64] of Object.entries(modes)) {
      saveImage(`borders/${backdrop}/${mode}-${index + 1}`, base64);
    }
  });
  return plans.map((parts) => keys.indexOf(JSON.stringify(parts)) + 1);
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
