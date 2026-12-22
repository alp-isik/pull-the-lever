// Makes the scene images for the Play page from the painted sheets in art-source/raw/ (not in git):
// cuts each green-screen sheet into sprites, puts the pictures of each doll before the hit (calm,
// scared, crying and others) on the same spot at one size, makes the backdrops with their borders
// (cut-backdrops.js, cut-borders.js),
// stands the dead dolls up for the group photo of the end screen (stand-up.js),
// makes the repeated felt grass of the ground and the plants in it, makes the night version of
// the dolls, the ground and the plants by turning the light off, cuts the track parts (a straight
// piece, the turnout, its two switch blades (turnout-blades.js) and the buffer stop), paints the
// grass blades in front of what lies on the grass and along the gravel of the tracks
// (grass-blades.js), gives the tram the colors of each city, and saves everything as WebP in client/src/assets/scene/, in a folder for each kind of picture,
// with the sprite sizes in sizes.json. What lies where on the sheets is in sheet-map.js.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run: node scripts/art/cut-sprites.js
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import * as prettier from "prettier";
import { TRACK_GRASS_PIECES } from "../../client/src/components/scene/geometry.js";
import { GROUND_COLOR, LEVER_COLORS, NIGHT_LAND, SKIN_PAINTS } from "./palette.js";
import {
  BLADE_PARTS,
  DOLL_GROUPS,
  DOLL_QUALITY,
  EDGE_BAND,
  GRASS_BLADES,
  GRASS_STRIPS,
  GROUND,
  JOBS,
  PLANT_SHEETS,
  PX_PER_UNIT,
  SPRITE_QUALITY,
  STANDING_PX_PER_UNIT,
  TRACK_PARTS,
  TRACK_PART_WIDTHS,
  TRACK_SHEET,
  TRACK_UNITS_PER_PIXEL,
  TURNOUT_ART,
} from "./sheet-map.js";
import { helpers, readSheet } from "./sheet-tools.js";
import { cutBackdrops } from "./cut-backdrops.js";
import { cutBorderPillar } from "./cut-borders.js";
import { paintGrassBlades } from "./grass-blades.js";
import { standUpDolls } from "./stand-up.js";
import { paintTurnout } from "./turnout-blades.js";

const OUT_FOLDER = "client/src/assets/scene";

// name: the folder and the file, such as "dolls/robber/calm".
function saveImage(name, base64) {
  const file = path.join(OUT_FOLDER, `${name}.webp`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(base64, "base64"));
}

// Runs in the browser. Keys out the green, finds the rows of sprites as runs of rows with paint
// in them, then the sprites in each row as runs of columns, and returns each sprite as WebP.
async function cutSheets({
  urls,
  unitsPerPixel,
  pxPerUnit,
  margin,
  alignBase,
  despillAll,
  lampBox,
  middles,
  edgeSide,
  edgeBand,
  paints,
  levers,
  leverSize,
  leverColors,
  quality,
  helpers,
}) {
  const { load, resize, toWebp, keyGreen, findBoxes, getEdge, cleanEdges, repaint, repaintLever } =
    new Function(`return (${helpers})()`)();
  const images = await Promise.all(urls.map(load));
  const keyed = images.map((image) => keyGreen(image, despillAll));
  for (const sheet of keyed) {
    if (paints.length > 0 || levers.length > 0) {
      cleanEdges(sheet);
    }
    repaint(sheet, paints);
    levers.forEach((lever) => repaintLever(sheet, lever, leverSize, leverColors));
  }
  const { width, height } = keyed[0];
  // The two sprites swap the pixels in lampBox, then each is mirrored left to right.
  function swapLampsAndMirror(sprites) {
    const { x, y, width: boxWidth, height: boxHeight } = lampBox;
    const contexts = sprites.map((sprite) => sprite.getContext("2d"));
    const lamps = contexts.map((context) => context.getImageData(x, y, boxWidth, boxHeight));
    contexts[0].putImageData(lamps[1], x, y);
    contexts[1].putImageData(lamps[0], x, y);
    sprites.forEach((sprite, index) => {
      const mirrored = new OffscreenCanvas(sprite.width, sprite.height);
      const context = mirrored.getContext("2d");
      context.scale(-1, 1);
      context.drawImage(sprite, -sprite.width, 0);
      sprites[index] = mirrored;
    });
  }
  // A pixel has paint when any sheet has a solid pixel there. Each box gets a margin around it.
  const isSolid = (x, y) => keyed.some((sheet) => sheet.pixels[(y * width + x) * 4 + 3] > 40);
  // paintX0 and paintX1 stay: a lined up box can reach into the next sprite on the sheet.
  const boxes = findBoxes(width, height, isSolid).map(({ x0, x1, y0, y1 }) => ({
    x0: x0 - margin,
    x1: x1 + margin,
    paintX0: x0 - margin,
    paintX1: x1 + margin,
    y0: y0 - margin,
    y1: y1 + margin,
  }));

  if (alignBase) {
    // Line the boxes up on the middle of each sprite's base: its widest row near the bottom.
    for (const box of boxes) {
      let left = width;
      let right = 0;
      for (let y = box.y1 - 60; y < box.y1; y++) {
        for (let x = box.x0; x <= box.x1; x++) {
          if (isSolid(x, y)) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
      }
      box.baseMiddle = (left + right) / 2;
    }
    const halfWidth = Math.max(
      ...boxes.map((box) => Math.max(box.baseMiddle - box.x0, box.x1 - box.baseMiddle)),
    );
    const top = Math.min(...boxes.map((box) => box.y0));
    const bottom = Math.max(...boxes.map((box) => box.y1));
    for (const box of boxes) {
      box.x0 = Math.round(box.baseMiddle - halfWidth);
      box.x1 = Math.round(box.baseMiddle + halfWidth);
      box.y0 = top;
      box.y1 = bottom;
    }
  }

  const scale = unitsPerPixel * pxPerUnit;
  const sheets = [];
  for (const sheet of keyed) {
    const smalls = boxes.map((box) => {
      const boxWidth = box.x1 - box.x0;
      const boxHeight = box.y1 - box.y0;
      const paintWidth = box.paintX1 - box.paintX0;
      const cut = new OffscreenCanvas(boxWidth, boxHeight);
      cut
        .getContext("2d")
        .drawImage(
          sheet.canvas,
          box.paintX0,
          box.y0,
          paintWidth,
          boxHeight,
          box.paintX0 - box.x0,
          0,
          paintWidth,
          boxHeight,
        );
      return resize(cut, Math.round(boxWidth * scale), Math.round(boxHeight * scale));
    });
    if (lampBox) {
      swapLampsAndMirror(smalls);
    }
    const sprites = [];
    for (const [index, small] of smalls.entries()) {
      const size = { width: small.width, height: small.height };
      if (middles) {
        const { x0, x1 } = boxes[index];
        const middle = ((middles[index] ?? (x0 + x1) / 2) - x0) * scale;
        size.middleX = Math.round(middle * 10) / 10;
      }
      const side = middles ? "left" : edgeSide;
      if (side) {
        size.edge = getEdge(small, side, edgeBand);
      }
      sprites.push({ base64: await toWebp(small, quality), size });
    }
    sheets.push(sprites);
  }
  return sheets;
}

// Runs in the browser. Cuts the pictures of each doll of a group. The living ones share one box, with
// the doll's middle line (the middle of its head) in the middle and its soles at the bottom, and all of
// them are equally long from top to soles, so they swap in place.
// urls: the sheet of each state. first: where the group starts on it. unitsPerPixel: one for each
// doll. deadUnitsPerPixel: the same for the dead sheet, or null when the dead doll is as long as the
// living one.
// Returns for each doll its pictures by state, each as { base64, size }. A size has the width, the
// height, and:
// - edge (scared): the outline of its left side (EDGE_BAND).
// - middleX, middleY (dead): the middle of the lying body, without the blood.
async function cutDolls({
  urls,
  first,
  gap,
  unitsPerPixel,
  deadUnitsPerPixel,
  pxPerUnit,
  edgeBand,
  paints,
  quality,
  helpers,
}) {
  const { load, halve, toWebp, keyGreen, findBoxes, getEdge, repaint } = new Function(
    `return (${helpers})()`,
  )();
  // The free edge around each sprite, in image pixels, and how much of a doll's length is
  // surely its head.
  const MARGIN = 2;
  const HEAD_SHARE = 0.3;
  // The light spots on the green clothes have a green lead of up to about 100 (keyGreen).
  const CLOTHES_LEAD = 110;

  // Where the head starts and ends across the doll: in columns for a living doll, in rows for a dead
  // one, whose head is on the left.
  function findHead(sheet, box, isDead) {
    const [top, soles] = isDead ? [box.x0, box.x1] : [box.y0, box.y1];
    const headEnd = top + (soles - top) * HEAD_SHARE;
    const isHead = (across) => {
      let count = 0;
      for (let along = top; along < headEnd; along++) {
        const [x, y] = isDead ? [along, across] : [across, along];
        if (sheet.pixels[(y * sheet.width + x) * 4 + 3] > 128) count++;
      }
      // Less than this can also be a hand.
      return count >= (headEnd - top) * 0.25;
    };
    let [first, last] = isDead ? [box.y0, box.y1] : [box.x0, box.x1];
    while (!isHead(first)) first++;
    while (!isHead(last)) last--;
    return { first, last };
  }

  // Draws a doll at this scale, with the top left corner of its box at (left, top).
  function draw(sheet, box, scale, width, height, left, top) {
    // A few pixels more, for the soft edge.
    const edge = 4;
    const cut = new OffscreenCanvas(box.x1 - box.x0 + 2 * edge, box.y1 - box.y0 + 2 * edge);
    cut.getContext("2d").drawImage(sheet.canvas, edge - box.x0, edge - box.y0);
    const result = new OffscreenCanvas(width, height);
    const context = result.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(
      halve(cut, cut.width * scale),
      left - edge * scale,
      top - edge * scale,
      cut.width * scale,
      cut.height * scale,
    );
    return result;
  }

  const count = unitsPerPixel.length;
  const sheets = {};
  for (const [state, url] of Object.entries(urls)) {
    const sheet = keyGreen(await load(url), false, CLOTHES_LEAD);
    repaint(sheet, paints);
    const isSolid = (x, y) => sheet.pixels[(y * sheet.width + x) * 4 + 3] > 40;
    const start = first[state] ?? 0;
    const boxes = findBoxes(sheet.width, sheet.height, isSolid, gap).slice(start, start + count);
    if (boxes.length !== count) {
      throw new Error(`${state}: found ${boxes.length} dolls, expected ${count}.`);
    }
    sheets[state] = { sheet, boxes };
  }

  // The living doll at index on the sheet of a state. middle: its middle line on the sheet.
  function findLivingDoll(state, index) {
    const { sheet, boxes } = sheets[state];
    const box = boxes[index];
    const head = findHead(sheet, box, false);
    const headWidth = head.last - head.first;
    return {
      sheet,
      box,
      length: box.y1 - box.y0,
      headWidth,
      middle: head.first + headWidth / 2,
    };
  }

  // The living pictures of a doll by state. finalLength: how long the doll is in image pixels.
  function makeLiving(index, finalLength) {
    const placed = Object.keys(sheets)
      .filter((state) => state !== "dead")
      .map((state) => {
        const doll = findLivingDoll(state, index);
        const scale = finalLength / doll.length;
        const reachLeft = (doll.middle - doll.box.x0) * scale;
        const reachRight = (doll.box.x1 - doll.middle) * scale;
        return { ...doll, state, scale, reachLeft, reachRight };
      });
    // The furthest any picture of the doll reaches from its middle line.
    const reaches = placed.flatMap(({ reachLeft, reachRight }) => [reachLeft, reachRight]);
    const halfWidth = Math.ceil(Math.max(...reaches)) + MARGIN;
    const width = 2 * halfWidth;
    const height = Math.ceil(finalLength) + 2 * MARGIN;
    const top = height - MARGIN - finalLength;
    const pictures = placed.map(({ state, sheet, box, scale, reachLeft }) => {
      const canvas = draw(sheet, box, scale, width, height, halfWidth - reachLeft, top);
      const more = state === "scared" ? { edge: getEdge(canvas, "left", edgeBand) } : {};
      return [state, { canvas, size: { width, height, ...more } }];
    });
    return Object.fromEntries(pictures);
  }

  function makeDead(index, scared, livingLength) {
    const { sheet, boxes } = sheets.dead;
    const box = boxes[index];
    const length = box.x1 - box.x0;
    const scale = deadUnitsPerPixel ? deadUnitsPerPixel[index] * pxPerUnit : livingLength / length;
    const finalLength = length * scale;
    const head = findHead(sheet, box, true);
    // The blood hides where the dead head ends, so it is as wide as the living one.
    const headWidth = (scared.headWidth * livingLength) / scared.length / scale;
    const middle = head.first + headWidth / 2;
    const width = Math.ceil(finalLength) + 2 * MARGIN;
    const height = Math.ceil((box.y1 - box.y0) * scale) + 2 * MARGIN;
    return {
      canvas: draw(sheet, box, scale, width, height, MARGIN, MARGIN),
      size: {
        width,
        height,
        middleX: round(MARGIN + finalLength / 2),
        middleY: round(MARGIN + (middle - box.y0) * scale),
      },
    };
  }

  const round = (value) => Math.round(value * 10) / 10;
  const results = [];
  for (let index = 0; index < count; index++) {
    const scared = findLivingDoll("scared", index);
    const finalLength = scared.length * unitsPerPixel[index] * pxPerUnit;
    const doll = {
      ...makeLiving(index, finalLength),
      dead: makeDead(index, scared, finalLength),
    };
    for (const [state, { canvas, size }] of Object.entries(doll)) {
      doll[state] = { base64: await toWebp(canvas, quality), size };
    }
    results.push(doll);
  }
  return results;
}

// Runs in the browser. Makes the grass of the ground from the grass swatch: a piece that repeats
// without a seam, with only its small blades (no lighter or darker areas), at the grass color. The
// night piece is the day piece with the light off. ground: see GROUND. Returns WebP for each mode.
async function makeGround({ url, ground, color, nightLand, helpers }) {
  const { load, resize, toWebp, turnLightOff } = new Function(`return (${helpers})()`)();
  const { swatchPxPerUnit, blend, flatten, gain, pxPerUnit, quality } = ground;
  const width = Math.floor(ground.width * swatchPxPerUnit);
  const height = Math.floor(ground.height * swatchPxPerUnit);
  const swatch = await load(url);

  // A piece of the swatch as red, green and blue values. The patch is blend pixels bigger than the
  // piece each way. Near its left and top edges, the piece blends into the pixels just past its right
  // and bottom edges, so where two pieces meet, the pixels run on.
  function cutPiece([x, y]) {
    const patch = new OffscreenCanvas(width + blend, height + blend);
    patch.getContext("2d").drawImage(swatch, -x, -y);
    const source = patch.getContext("2d").getImageData(0, 0, patch.width, patch.height).data;
    const read = (px, py, channel) => source[(py * patch.width + px) * 4 + channel];
    // A row of the piece: near the left edge it blends into the pixels past the right edge.
    const readRow = (px, py, channel) => {
      const share = Math.min(1, px / blend);
      if (share === 1) {
        return read(px, py, channel);
      }
      return read(px, py, channel) * share + read(px + width, py, channel) * (1 - share);
    };
    const piece = new Float32Array(width * height * 3);
    for (let py = 0; py < height; py++) {
      const share = Math.min(1, py / blend);
      for (let px = 0; px < width; px++) {
        for (let channel = 0; channel < 3; channel++) {
          let value = readRow(px, py, channel);
          if (share < 1) {
            value = value * share + readRow(px, py + height, channel) * (1 - share);
          }
          piece[(py * width + px) * 3 + channel] = value;
        }
      }
    }
    return piece;
  }

  // The average of each value and its neighbors up to radius away, first across, then down. It wraps
  // around the edges, as the piece repeats.
  function blur(values, radius) {
    const size = 2 * radius + 1;
    const across = new Float32Array(values.length);
    for (let py = 0; py < height; py++) {
      const at = (px) => values[py * width + ((px + width) % width)];
      let sum = 0;
      for (let step = -radius; step <= radius; step++) sum += at(step);
      for (let px = 0; px < width; px++) {
        across[py * width + px] = sum / size;
        sum += at(px + radius + 1) - at(px - radius);
      }
    }
    const result = new Float32Array(values.length);
    for (let px = 0; px < width; px++) {
      const at = (py) => across[((py + height) % height) * width + px];
      let sum = 0;
      for (let step = -radius; step <= radius; step++) sum += at(step);
      for (let py = 0; py < height; py++) {
        result[py * width + px] = sum / size;
        sum += at(py + radius + 1) - at(py - radius);
      }
    }
    return result;
  }
  const blurTimes = (values, radius, times) =>
    Array.from({ length: times }).reduce((result) => blur(result, radius), values);

  // Each pixel divided by the soft light around it: every area gets the same light, and only the
  // blades stay. Three blurs in a row come close to a soft one.
  const piece = cutPiece([0, 0]);
  const light = Float32Array.from(
    { length: width * height },
    (_, at) => piece[at * 3] * 0.3 + piece[at * 3 + 1] * 0.59 + piece[at * 3 + 2] * 0.11,
  );
  const around = blurTimes(light, flatten, 3);
  const even = piece.map((value, at) => value / around[Math.floor(at / 3)]);
  const averages = [0, 1, 2].map(
    (channel) =>
      even.reduce((sum, value, at) => (at % 3 === channel ? sum + value : sum), 0) /
      (width * height),
  );
  // The blades stand out gain times as much, around the grass color.
  const canvas = new OffscreenCanvas(width, height);
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel++) {
    for (let channel = 0; channel < 3; channel++) {
      const share = even[pixel * 3 + channel] / averages[channel];
      pixels[pixel * 4 + channel] = color[channel] * (1 + gain * (share - 1));
    }
    pixels[pixel * 4 + 3] = 255;
  }
  canvas.getContext("2d").putImageData(new ImageData(pixels, width, height), 0, 0);

  // Makes it smaller as 3 by 3 pieces, and keeps the middle one, so the edges still meet.
  async function save() {
    const [smallWidth, smallHeight] = [ground.width, ground.height].map((size) =>
      Math.round(size * pxPerUnit),
    );
    const tiled = new OffscreenCanvas(width * 3, height * 3);
    for (let column = 0; column < 3; column++) {
      for (let row = 0; row < 3; row++) {
        tiled.getContext("2d").drawImage(canvas, column * width, row * height);
      }
    }
    const small = new OffscreenCanvas(smallWidth, smallHeight);
    small
      .getContext("2d")
      .drawImage(resize(tiled, smallWidth * 3, smallHeight * 3), -smallWidth, -smallHeight);
    return toWebp(small, quality);
  }
  const day = await save();
  turnLightOff({ canvas, pixels, width, height }, nightLand);
  return { day, night: await save() };
}

// Runs in the browser. Cuts the plants off a sheet: keys out the green, cuts each cell to its paint, so the
// foot of a plant is the bottom edge, and gives them all the scale of the sheet. The night picture is the
// day one with the light off, like the grass it stands on. Returns WebP for each mode, and the size, for each
// plant. footLeft, footRight: where it touches the ground, for its shadow.
async function cutPlants({ url, sheet, pxPerUnit, quality, helpers }) {
  const { load, resize, toWebp, keyGreen, turnLightOff } = new Function(`return (${helpers})()`)();
  const { plants, columnEnds, rowEnds, unitsPerPixel, night } = sheet;
  const { canvas, pixels, width, height } = keyGreen(await load(url), false);
  // The box of the paint in a part of a picture. from: how much paint a pixel needs.
  const findPaint = (data, across, from, box) => {
    let [left, top, right, bottom] = [box.right, box.bottom, box.left, box.top];
    for (let y = box.top; y < box.bottom; y++) {
      for (let x = box.left; x < box.right; x++) {
        if (data[(y * across + x) * 4 + 3] > from) {
          [left, top] = [Math.min(left, x), Math.min(top, y)];
          [right, bottom] = [Math.max(right, x + 1), Math.max(bottom, y + 1)];
        }
      }
    }
    return { left, top, right, bottom };
  };
  const results = [];
  for (const [index, name] of plants.entries()) {
    if (name === null) continue;
    const column = index % columnEnds.length;
    const row = Math.floor(index / columnEnds.length);
    const { left, top, right, bottom } = findPaint(pixels, width, 10, {
      left: columnEnds[column - 1] ?? 0,
      top: rowEnds[row - 1] ?? 0,
      right: Math.min(columnEnds[column], width),
      bottom: Math.min(rowEnds[row], height),
    });
    const cut = new OffscreenCanvas(right - left, bottom - top);
    cut.getContext("2d").drawImage(canvas, -left, -top);
    const scale = unitsPerPixel * pxPerUnit;
    const small = resize(cut, Math.round(cut.width * scale), Math.round(cut.height * scale));
    const size = { width: small.width, height: small.height };
    const day = await toWebp(small, quality);
    const { data } = small.getContext("2d").getImageData(0, 0, size.width, size.height);
    // Its lowest rows of paint.
    const foot = findPaint(data, size.width, 100, {
      left: 0,
      top: Math.floor(size.height * 0.85),
      right: size.width,
      bottom: size.height,
    });
    turnLightOff({ canvas: small, pixels: data, ...size }, night);
    results.push({
      name,
      size: { ...size, footLeft: foot.left, footRight: foot.right },
      day,
      night: await toWebp(small, quality),
    });
  }
  return results;
}

// Runs in the browser. Cuts the track parts off the track sheet, each at its width in the scene
// (or the sheet's own scale), with how far below its top edge its rails' middle line is.
async function cutTrackParts({ url, parts, widths, unitsPerPixel, pxPerUnit, quality, helpers }) {
  const { load, resize, toWebp, keyGreen } = new Function(`return (${helpers})()`)();
  const sheet = keyGreen(await load(url), true);
  const results = [];
  for (const part of parts) {
    const sheetWidth = part.right - part.left;
    const sheetHeight = part.bottom - part.top;
    const unitsAcross = widths[part.name] ?? sheetWidth * unitsPerPixel;
    const cut = new OffscreenCanvas(Math.ceil(sheetWidth), sheetHeight);
    cut
      .getContext("2d")
      .drawImage(
        sheet.canvas,
        part.left,
        part.top,
        sheetWidth,
        sheetHeight,
        0,
        0,
        sheetWidth,
        sheetHeight,
      );
    for (const { from, to, y } of part.gravelEnds ?? []) {
      cut.getContext("2d").clearRect(from - part.left, y - part.top, to - from, part.bottom - y);
    }
    const small = resize(
      cut,
      Math.round(unitsAcross * pxPerUnit),
      Math.round(sheetHeight * unitsPerPixel * pxPerUnit),
    );
    results.push({
      name: part.name,
      base64: await toWebp(small, quality),
      width: small.width,
      height: small.height,
      railsY: Math.round((part.railsY - part.top) * unitsPerPixel * pxPerUnit * 10) / 10,
    });
  }
  return results;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const sizes = { pxPerUnit: PX_PER_UNIT, edgeBand: EDGE_BAND, backdrops: {}, sprites: {} };

  const ground = await page.evaluate(makeGround, {
    url: readSheet(GROUND.source),
    ground: GROUND,
    color: GROUND_COLOR,
    nightLand: NIGHT_LAND,
    helpers,
  });
  for (const [mode, base64] of Object.entries(ground)) {
    saveImage(`ground/${mode}`, base64);
  }
  const feltUrls = Object.fromEntries(
    Object.entries(ground).map(([mode, base64]) => [mode, `data:image/webp;base64,${base64}`]),
  );

  const { boxes, joinEnd } = await cutBackdrops(page, saveImage, feltUrls);
  sizes.backdrops = boxes;
  for (const mode of ["day", "night"]) sizes.sprites[`water-end/${mode}`] = joinEnd;
  sizes.borderPillar = await cutBorderPillar(page, saveImage);

  for (const sheet of PLANT_SHEETS) {
    const plants = await page.evaluate(cutPlants, {
      url: readSheet(sheet.source),
      sheet,
      pxPerUnit: PX_PER_UNIT,
      quality: SPRITE_QUALITY,
      helpers,
    });
    for (const { name, size, day, night } of plants) {
      for (const [mode, base64] of Object.entries({ day, night })) {
        saveImage(`plants/${name}/${mode}`, base64);
        sizes.sprites[`plants/${name}/${mode}`] = size;
      }
    }
  }

  const turnout = await page.evaluate(paintTurnout, {
    ...TURNOUT_ART,
    url: readSheet(TRACK_SHEET),
    groundUrl: readSheet(TURNOUT_ART.ground),
    helpers,
  });
  // The track parts, for the grass blades along their edges.
  const trackPictures = {};
  const trackJobs = [
    { url: turnout.fixed, parts: TRACK_PARTS },
    ...turnout.blades.map((url, index) => ({ url, parts: [BLADE_PARTS[index]] })),
  ];
  for (const { url, parts } of trackJobs) {
    const trackParts = await page.evaluate(cutTrackParts, {
      url,
      parts,
      widths: TRACK_PART_WIDTHS,
      unitsPerPixel: TRACK_UNITS_PER_PIXEL,
      pxPerUnit: PX_PER_UNIT,
      quality: SPRITE_QUALITY,
      helpers,
    });
    for (const { name, base64, width, height, railsY } of trackParts) {
      saveImage(name, base64);
      sizes.sprites[name] = { width, height, railsY };
      trackPictures[name] = base64;
    }
  }

  const grassBlades = await page.evaluate(paintGrassBlades, {
    feltUrl: feltUrls.day,
    strips: GRASS_STRIPS,
    tracks: ["straight", "turnout"].map((part, index) => ({
      name: `tracks/${part}`,
      url: `data:image/webp;base64,${trackPictures[`tracks/${part}`]}`,
      repeats: part === "straight" ? TRACK_GRASS_PIECES : 1,
      seed: index + 1,
    })),
    blades: GRASS_BLADES,
    nightLand: NIGHT_LAND,
    pxPerUnit: PX_PER_UNIT,
    helpers,
  });
  for (const { name, day, night, size } of [...grassBlades.strips, ...grassBlades.tracks]) {
    for (const [mode, base64] of Object.entries({ day, night })) {
      saveImage(`grass-blades/${name}/${mode}`, base64);
      sizes.sprites[`grass-blades/${name}/${mode}`] = size;
    }
  }

  for (const job of JOBS) {
    const sheets = await page.evaluate(cutSheets, {
      urls: job.sheets.map(readSheet),
      unitsPerPixel: job.unitsPerPixel,
      pxPerUnit: PX_PER_UNIT,
      margin: job.margin ?? 6,
      alignBase: Boolean(job.alignBase),
      despillAll: Boolean(job.despillAll),
      lampBox: job.lampBox ?? null,
      middles: job.middles ?? null,
      edgeSide: job.edgeSide ?? null,
      edgeBand: EDGE_BAND,
      paints: job.paints ?? [],
      levers: job.levers ?? [],
      leverSize: job.leverSize ?? null,
      leverColors: LEVER_COLORS,
      quality: job.quality ?? SPRITE_QUALITY,
      helpers,
    });
    job.names.forEach((names, sheetIndex) => {
      if (sheets[sheetIndex].length !== names.length) {
        throw new Error(
          `${job.sheets[sheetIndex]}: found ${sheets[sheetIndex].length} sprites, expected ${names.length}.`,
        );
      }
      names.forEach((name, index) => {
        if (name === null) {
          return;
        }
        const { base64, size } = sheets[sheetIndex][index];
        saveImage(name, base64);
        sizes.sprites[name] = size;
      });
    });
  }

  for (const group of DOLL_GROUPS) {
    const { folder, names, sheets, first = {}, gap, unitsPerPixel, deadUnitsPerPixel } = group;
    const { paints = SKIN_PAINTS, bloodless = [] } = group;
    const forEachDoll = (size) => names.map((name) => size[name] ?? size.all ?? size);
    const dolls = await page.evaluate(cutDolls, {
      urls: Object.fromEntries(
        Object.entries(sheets).map(([state, sheet]) => [state, readSheet(sheet)]),
      ),
      first,
      gap,
      unitsPerPixel: forEachDoll(unitsPerPixel),
      deadUnitsPerPixel: deadUnitsPerPixel ? forEachDoll(deadUnitsPerPixel) : null,
      pxPerUnit: PX_PER_UNIT,
      edgeBand: EDGE_BAND,
      paints,
      quality: DOLL_QUALITY,
      helpers,
    });
    names.forEach((name, index) => {
      for (const [state, { base64, size }] of Object.entries(dolls[index])) {
        saveImage(`dolls/${folder}/${name}/${state}`, base64);
        sizes.sprites[`dolls/${folder}/${name}/${state}`] = size;
      }
    });

    const standing = await page.evaluate(standUpDolls, {
      url: readSheet(sheets.dead),
      first: first.dead ?? 0,
      gap,
      dolls: names.map((name, index) => ({
        // As long as its dead picture, which has a free edge of 2 pixels at both ends.
        length: (dolls[index].dead.size.width - 4) / PX_PER_UNIT,
        hasBlood: !bloodless.includes(name),
      })),
      paints,
      pxPerUnit: STANDING_PX_PER_UNIT,
      quality: DOLL_QUALITY,
      helpers,
    });
    names.forEach((name, index) => {
      const { base64, width, height } = standing[index];
      saveImage(`dolls/${folder}/${name}/standing`, base64);
      // Every size is in pixels at PX_PER_UNIT. This picture has more pixels than that.
      sizes.sprites[`dolls/${folder}/${name}/standing`] = {
        width: Math.round(width * PX_PER_UNIT * 10) / 10,
        height: Math.round(height * PX_PER_UNIT * 10) / 10,
      };
    });
  }

  const sizesFile = path.join(OUT_FOLDER, "sizes.json");
  const formatOptions = { ...(await prettier.resolveConfig(sizesFile)), parser: "json" };
  writeFileSync(sizesFile, await prettier.format(JSON.stringify(sizes, null, 2), formatOptions));
  console.log(`Saved the images in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
