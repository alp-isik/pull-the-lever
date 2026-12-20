// Makes the scene images for the Play page from the painted sheets in art-source/raw/ (not in git):
// cuts each green-screen sheet into sprites, puts the pictures of each doll before the hit (calm,
// worried, crying and the steps of its hands) on the same spot at one size, cuts the far land (the hills, or a city) off each panorama tile and keys out its plain sky, makes the repeated
// felt grass of the ground, makes the night version of both by turning the light off, cuts the track
// parts (a straight piece, the turnout and the buffer stop), gives the tram the colors of each city,
// and saves everything as WebP in client/src/assets/scene/, in a folder for each kind of picture,
// with the sprite sizes in sizes.json. What lies where on the sheets is in sheet-map.js.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run: node scripts/art/cut-sprites.js
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import * as prettier from "prettier";
import { HORIZON } from "../../client/src/components/scene/geometry.js";
import {
  CLOUD_PAINTS,
  LAND_PAINTS,
  LEVER_COLORS,
  NIGHT_LAND,
  SKIN_PAINTS,
  WHITE_PAINTS,
} from "./palette.js";
import {
  BACKDROP_EDGE,
  BACKDROP_QUALITY,
  BACKDROPS,
  DOLL_GROUPS,
  DOLL_QUALITY,
  EDGE_BAND,
  GROUND,
  JOBS,
  PX_PER_UNIT,
  SPRITE_QUALITY,
  SWING,
  SWING_PARTS,
  TRACK_PARTS,
  TRACK_PART_WIDTHS,
  TRACK_SHEET,
  TRACK_UNITS_PER_PIXEL,
} from "./sheet-map.js";
import { helpers, readSheet } from "./sheet-tools.js";
import { getSwingLines, paintSwing } from "./swing-track.js";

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
// - edge (worried): the outline of its left side (EDGE_BAND).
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
      const more = state === "worried" ? { edge: getEdge(canvas, "left", edgeBand) } : {};
      return [state, { canvas, size: { width, height, ...more } }];
    });
    return Object.fromEntries(pictures);
  }

  function makeDead(index, worried, livingLength) {
    const { sheet, boxes } = sheets.dead;
    const box = boxes[index];
    const length = box.x1 - box.x0;
    const scale = deadUnitsPerPixel ? deadUnitsPerPixel[index] * pxPerUnit : livingLength / length;
    const finalLength = length * scale;
    const head = findHead(sheet, box, true);
    // The blood hides where the dead head ends, so it is as wide as the living one.
    const headWidth = (worried.headWidth * livingLength) / worried.length / scale;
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
    const worried = findLivingDoll("worried", index);
    const finalLength = worried.length * unitsPerPixel[index] * pxPerUnit;
    const doll = {
      ...makeLiving(index, finalLength),
      dead: makeDead(index, worried, finalLength),
    };
    for (const [state, { canvas, size }] of Object.entries(doll)) {
      doll[state] = { base64: await toWebp(canvas, quality), size };
    }
    results.push(doll);
  }
  return results;
}

// Runs in the browser. Cuts the far land off a panorama tile: the rows above the horizon, which
// fade out from horizon[0] to horizon[1], with the plain sky keyed out. A city's tile first gets the
// outer edges of a hills tile (edgeUrl), up to the columns of edge. unpainted: boxes that do not get the
// paint of the land. Makes the night version from it. Returns both, for finishPanorama.
async function cutFarTile({
  url,
  edgeUrl,
  edge,
  horizon,
  landPaints,
  cloudPaints,
  clouds,
  cloudEdge = [1.15, 1.4],
  windows,
  unpainted,
  whites = [],
  whitePaints,
  skyHoles,
  nightLand,
  helpers,
}) {
  const { load, toOklch, ramp, isInBoxes, cleanEdges, repaint, turnLightOff } = new Function(
    `return (${helpers})()`,
  )();
  const image = await load(url);
  const width = image.width;
  const height = horizon[1];
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height).data;
  if (edgeUrl) {
    context.drawImage(await load(edgeUrl), 0, 0);
    const edgePixels = context.getImageData(0, 0, width, height).data;
    for (let i = 0; i < pixels.length; i++) {
      const x = Math.floor(i / 4) % width;
      const share = ramp(Math.min(x, width - 1 - x), edge);
      pixels[i] = edgePixels[i] + (pixels[i] - edgePixels[i]) * share;
    }
  }

  // The sky is one plain color: the middle value of each channel in the top row. Flood fill from the
  // top edge and from the holes with pixels close to it, with a soft edge.
  function clearSky() {
    const skyColor = [0, 1, 2].map((channel) => {
      const row = Array.from({ length: width }, (_, x) => pixels[x * 4 + channel]);
      return row.sort((a, b) => a - b)[Math.floor(width / 2)];
    });
    const distance = (i) =>
      Math.hypot(...skyColor.map((value, channel) => pixels[i * 4 + channel] - value));
    const sky = new Uint8Array(width * height);
    const stack = [];
    for (let i = 0; i < width * height; i++) {
      const isHole = isInBoxes(skyHoles, i % width, Math.floor(i / width)) && distance(i) < 20;
      if (i < width || isHole) stack.push(i);
    }
    while (stack.length > 0) {
      const i = stack.pop();
      if (i < 0 || i >= width * height || sky[i] || distance(i) > 30) {
        continue;
      }
      sky[i] = 1;
      const x = i % width;
      if (x > 0) stack.push(i - 1);
      if (x < width - 1) stack.push(i + 1);
      stack.push(i - width, i + width);
    }
    // The light edge of a cloud is as light as the sky, but more colorful.
    const skyChroma = toOklch(skyColor).chroma;
    const cloudChromas = cloudEdge.map((share) => share * skyChroma);
    const alphas = new Uint8ClampedArray(width * height).fill(255);
    for (let i = 0; i < width * height; i++) {
      if (isInBoxes(clouds, i % width, Math.floor(i / width))) {
        alphas[i] = 255 * ramp(toOklch(pixels.subarray(i * 4, i * 4 + 3)).chroma, cloudChromas);
      } else if (sky[i]) {
        alphas[i] = 255 * ramp(distance(i), [18, 30]);
      }
    }
    alphas.forEach((alpha, i) => (pixels[i * 4 + 3] = alpha));
  }

  // A picture of these pixels that fades out at the horizon.
  function drawFaded(source) {
    const faded = source.slice();
    for (let y = horizon[0]; y < height; y++) {
      const fade = 1 - (y - horizon[0]) / (horizon[1] - horizon[0]);
      for (let x = 0; x < width; x++) faded[(y * width + x) * 4 + 3] *= fade;
    }
    const picture = new OffscreenCanvas(width, height);
    picture.getContext("2d").putImageData(new ImageData(faded, width, height), 0, 0);
    return picture;
  }

  clearSky();
  const sheet = { canvas, pixels, width, height };
  // Else a thin line of the old sky shows around the hills. Not on thin things such as the sails of
  // the mill: they are all edge.
  cleanEdges(sheet, skyHoles);
  repaint(sheet, landPaints, null, unpainted);
  repaint(sheet, cloudPaints, clouds);
  repaint(sheet, whitePaints, whites, unpainted);
  const day = drawFaded(pixels);
  turnLightOff(sheet, nightLand, windows);
  return { day, night: drawFaded(pixels) };
}

// Runs in the browser. Makes the felt grass of the ground from a clean patch of a tile: a piece that
// repeats without a seam. The patch is blend pixels bigger than the piece each way. Near its left and
// top edges, the piece blends into the pixels just past its right and bottom edges, so where two
// pieces meet, the pixels run on. The night piece is the day piece with the light off. Returns WebP
// for each mode.
async function makeGround({ url, ground, pxPerUnit, paints, nightLand, quality, helpers }) {
  const { load, resize, toWebp, repaint, turnLightOff } = new Function(`return (${helpers})()`)();
  const { x, y, width, height, blend } = ground;
  const patch = new OffscreenCanvas(width + blend, height + blend);
  patch.getContext("2d").drawImage(await load(url), -x, -y);
  const source = patch.getContext("2d").getImageData(0, 0, patch.width, patch.height).data;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  const data = context.createImageData(width, height);
  const read = (px, py, channel) => source[(py * patch.width + px) * 4 + channel];
  // A row of the piece: near the left edge it blends into the pixels past the right edge.
  const readRow = (px, py, channel) => {
    const share = Math.min(1, px / blend);
    if (share === 1) {
      return read(px, py, channel);
    }
    return read(px, py, channel) * share + read(px + width, py, channel) * (1 - share);
  };
  for (let py = 0; py < height; py++) {
    const share = Math.min(1, py / blend);
    for (let px = 0; px < width; px++) {
      for (let channel = 0; channel < 3; channel++) {
        let value = readRow(px, py, channel);
        if (share < 1) {
          value = value * share + readRow(px, py + height, channel) * (1 - share);
        }
        data.data[(py * width + px) * 4 + channel] = value;
      }
      data.data[(py * width + px) * 4 + 3] = 255;
    }
  }
  context.putImageData(data, 0, 0);
  const piece = { canvas, pixels: data.data, width, height };
  const save = () =>
    toWebp(resize(canvas, Math.round(width * pxPerUnit), Math.round(height * pxPerUnit)), quality);
  repaint(piece, paints);
  const day = await save();
  turnLightOff(piece, nightLand);
  return { day, night: await save() };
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

// Runs in the browser. The tiles were painted one by one, so where two meet, the grass can be a
// little lighter on one side. Near each seam, every row moves toward the colors both tiles have
// there, so the seam does not show. The last tile meets the first, so the track can loop. Then
// each tile shrinks to PX_PER_UNIT and returns as WebP, in the order they were painted.
async function finishPanorama(tiles, { pxPerUnit, quality, helpers }) {
  const { resize, toWebp } = new Function(`return (${helpers})()`)();
  // How many columns at an edge give its color, and how far in from the seam the change fades.
  const EDGE_COLUMNS = 24;
  const BLEND_WIDTH = 260;
  const results = tiles.map(() => ({}));
  for (const mode of ["day", "night"]) {
    const canvases = tiles.map((tile) => tile[mode]);
    const { width, height } = canvases[0];
    const datas = canvases.map((canvas) =>
      canvas.getContext("2d").getImageData(0, 0, width, height),
    );
    // The middle value of each color in a row of the edge columns: a tree at the edge does not
    // move it much.
    const edgeColors = (pixels, firstColumn) => {
      const rows = [];
      for (let y = 0; y < height; y++) {
        const channels = [[], [], []];
        for (let x = firstColumn; x < firstColumn + EDGE_COLUMNS; x++) {
          const i = (y * width + x) * 4;
          if (pixels[i + 3] < 250) continue;
          for (let channel = 0; channel < 3; channel++) channels[channel].push(pixels[i + channel]);
        }
        rows.push(
          channels.map((values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]),
        );
      }
      return rows;
    };
    const shifts = tiles.map(() => ({ left: [], right: [] }));
    tiles.forEach((tile, index) => {
      const next = (index + 1) % tiles.length;
      const rightEdge = edgeColors(datas[index].data, width - EDGE_COLUMNS);
      const leftEdge = edgeColors(datas[next].data, 0);
      for (let y = 0; y < height; y++) {
        const a = rightEdge[y];
        const b = leftEdge[y];
        const isGround =
          a.every((value) => value !== undefined) && b.every((value) => value !== undefined);
        shifts[index].right.push(
          isGround ? a.map((value, channel) => (b[channel] - value) / 2) : [0, 0, 0],
        );
        shifts[next].left.push(
          isGround ? b.map((value, channel) => (a[channel] - value) / 2) : [0, 0, 0],
        );
      }
    });
    datas.forEach((data, index) => {
      const pixels = data.data;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < BLEND_WIDTH; x++) {
          const fade = 1 - x / BLEND_WIDTH;
          const left = (y * width + x) * 4;
          const right = (y * width + width - 1 - x) * 4;
          for (let channel = 0; channel < 3; channel++) {
            pixels[left + channel] += shifts[index].left[y][channel] * fade;
            pixels[right + channel] += shifts[index].right[y][channel] * fade;
          }
        }
      }
      canvases[index].getContext("2d").putImageData(data, 0, 0);
    });
    for (const [index, canvas] of canvases.entries()) {
      const small = resize(canvas, Math.round(width * pxPerUnit), Math.round(height * pxPerUnit));
      results[index][mode] = await toWebp(small, quality);
    }
  }
  return results;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const sizes = { pxPerUnit: PX_PER_UNIT, edgeBand: EDGE_BAND, backdrops: {}, sprites: {} };

  for (const [name, places] of Object.entries(BACKDROPS)) {
    const isCity = name !== "hills";
    const tiles = await page.evaluateHandle(() => []);
    for (const [index, place] of places.entries()) {
      const tile = await page.evaluateHandle(cutFarTile, {
        ...place,
        url: readSheet(place.sheet),
        edgeUrl: isCity ? readSheet(BACKDROPS.hills[index].sheet) : null,
        edge: BACKDROP_EDGE,
        // The yellow windows of a city are so close to the grass that they would turn green.
        unpainted: isCity ? place.windows : [],
        horizon: HORIZON,
        landPaints: LAND_PAINTS,
        cloudPaints: CLOUD_PAINTS,
        whitePaints: WHITE_PAINTS,
        nightLand: NIGHT_LAND,
        helpers,
      });
      await tiles.evaluate((list, tile) => list.push(tile), tile);
    }
    const results = await tiles.evaluate(finishPanorama, {
      pxPerUnit: PX_PER_UNIT,
      quality: BACKDROP_QUALITY,
      helpers,
    });
    results.forEach((modes, index) => {
      for (const [mode, base64] of Object.entries(modes)) {
        saveImage(`backdrops/${name}/${mode}-${index + 1}`, base64);
      }
    });
    sizes.backdrops[name] = places.map(({ clouds }) => ({
      clouds: clouds.map(({ left, right, bottom }) => ({
        left,
        width: right - left,
        height: bottom,
      })),
    }));
  }

  const ground = await page.evaluate(makeGround, {
    url: readSheet("round3/panorama-day-tile-1"),
    ground: GROUND,
    pxPerUnit: PX_PER_UNIT,
    paints: LAND_PAINTS,
    nightLand: NIGHT_LAND,
    quality: BACKDROP_QUALITY,
    helpers,
  });
  for (const [mode, base64] of Object.entries(ground)) {
    saveImage(`ground/${mode}`, base64);
  }

  const { ground: turnoutGround, rails } = await page.evaluate(paintSwing, {
    ...SWING,
    url: readSheet(TRACK_SHEET),
    groundUrl: readSheet(SWING.ground),
    lines: getSwingLines(SWING),
    helpers,
  });
  const trackJobs = [
    { url: turnoutGround, parts: TRACK_PARTS },
    ...rails.map((url, index) => ({ url, parts: [SWING_PARTS[index]] })),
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
    const { paints = SKIN_PAINTS } = group;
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
  }

  const sizesFile = path.join(OUT_FOLDER, "sizes.json");
  const formatOptions = { ...(await prettier.resolveConfig(sizesFile)), parser: "json" };
  writeFileSync(sizesFile, await prettier.format(JSON.stringify(sizes, null, 2), formatOptions));
  console.log(`Saved the images in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
