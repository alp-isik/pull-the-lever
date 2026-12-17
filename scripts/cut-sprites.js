// Makes the scene images for the Play page from the painted sheets in art-source/raw/ (not in git):
// cuts each green-screen sheet into sprites, turns each panorama tile's wooden track into metal
// rails, makes the swinging rails of the switch, keys out the plain sky and margin, and saves
// everything as WebP in client/src/assets/scene/, with the sprite sizes in sizes.json.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run: node scripts/cut-sprites.js
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { RAIL_LINES, SWITCH } from "../client/src/components/scene/geometry.js";
import { MOONLIGHT_MATRIX } from "../client/src/components/scene/moonlight.js";

const RAW_FOLDER = "art-source/raw";
const OUT_FOLDER = "client/src/assets/scene";

// Image pixels per scene unit. A scene unit is one pixel of a painted panorama tile (2172 x 724).
// The scene on a laptop shows up to about 0.45 CSS px per unit, so 0.9 is 2x for sharp screens.
const PX_PER_UNIT = 0.9;

// Each job: sheets that share one cut layout (the same sprites in the same places), the sprite
// names in reading order (row by row, left to right) for each sheet, and how many scene units
// one sheet pixel is.
// alignBase: the sprites share one box, lined up on their bases, so they can swap in place.
// despillAll: the sprite has no real green, so take green out of every pixel, not only the edges.
// clearAbove: lines on the sheet, each from [x, y] to [x, y]: everything above a line goes. The
// cut boxes stay as they were, so anchors in shares of the image size still fit.
const JOBS = [
  {
    sheets: ["tram-angles"],
    names: [["tram-0", "tram-15", "tram-30", "tram-45"]],
    unitsPerPixel: 0.55,
    despillAll: true,
    // The pantographs, above the roof's back edge: the scene has no overhead wire, so the tram
    // runs without one, like a toy.
    clearAbove: [
      [
        [238, 315],
        [396, 315],
      ],
      [
        [744, 309],
        [902, 318],
      ],
      [
        [1244, 295],
        [1410, 323],
      ],
      [
        [1746, 273],
        [1890, 320],
      ],
    ],
  },
  {
    // The player at the railway lever, from fully left to fully pulled (the signal turns green).
    sheets: ["round2/player-at-railway-lever-frames-4"],
    names: [["player-1", "player-2", "player-3", "player-4"]],
    unitsPerPixel: 0.37,
    alignBase: true,
  },
  {
    // The railway lever alone, for the icons on the answer cards.
    sheets: ["round2/lever-railway-new"],
    names: [["lever-leave", "lever-pull"]],
    unitsPerPixel: 0.3,
    alignBase: true,
  },
  {
    sheets: ["dolls-worried", "dolls-shocked"],
    names: faces(["doll-1", "doll-2", "doll-3", "doll-4", "doll-5", "doll-6"]),
    unitsPerPixel: 0.3,
  },
  {
    sheets: ["roles-a-worried", "roles-a-crying"],
    names: faces(["villain", "worker", "selfie", "child"]),
    unitsPerPixel: 0.24,
  },
  {
    sheets: ["roles-b-worried", "roles-b-crying"],
    names: faces(["prisoner", "robber", "surgeon", "scientist"]),
    unitsPerPixel: 0.24,
  },
  {
    sheets: ["roles-c-worried", "roles-c-crying"],
    names: faces(["old", "pregnant", "you", "mother"]),
    unitsPerPixel: 0.24,
  },
  {
    // Dead dolls in painted blood (the plain dolls 1 to 5), and 3 blood pieces for the track.
    sheets: ["round2/dead-dolls-plain-and-blood"],
    names: [
      [
        "dead-doll-1",
        "dead-doll-2",
        "dead-doll-3",
        "dead-doll-4",
        "dead-doll-5",
        "blood-splash",
        "blood-smear",
        "blood-splat",
      ],
    ],
    unitsPerPixel: 0.45,
  },
  {
    sheets: ["round2/dead-dolls-roles"],
    names: [["dead-surgeon", "dead-worker", "dead-child", "dead-old", "dead-prisoner"]],
    unitsPerPixel: 0.37,
  },
];

// The panorama tiles: each day tile and the night tile painted over it, which lines up with it.
const TILES = [1, 2, 3];
// The rails sheet: a straight piece on top, a switch below it. Only the straight piece is used.
const RAILS_SHEET = "round2/track-option-a-metal-rails";
// Scene units per rails sheet pixel: the sleepers then cover the painted track's width.
const RAILS_UNITS_PER_PIXEL = 0.47;
// The painted track turns into a gravel bed under the rails, in each mode's color.
const BALLAST_COLORS = { day: [150, 140, 126], night: [72, 80, 98] };

const BACKDROP_QUALITY = 0.8;
const SPRITE_QUALITY = 0.85;

function faces(roles) {
  return [roles.map((role) => `${role}-worried`), roles.map((role) => `${role}-crying`)];
}

function readSheet(name) {
  const bytes = readFileSync(path.join(RAW_FOLDER, `${name}.png`));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

function saveImage(name, base64) {
  writeFileSync(path.join(OUT_FOLDER, `${name}.webp`), Buffer.from(base64, "base64"));
}

// Runs in the browser: the shared helpers, as one function that returns them.
function pageHelpers() {
  async function load(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }

  // Halves the size in steps, then the last step to the exact size: one big step blurs less
  // well and can skip pixels.
  function resize(canvas, width, height) {
    let current = canvas;
    while (current.width / 2 > width) {
      const half = new OffscreenCanvas(
        Math.round(current.width / 2),
        Math.round(current.height / 2),
      );
      const context = half.getContext("2d");
      context.imageSmoothingQuality = "high";
      context.drawImage(current, 0, 0, half.width, half.height);
      current = half;
    }
    const result = new OffscreenCanvas(width, height);
    const context = result.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(current, 0, 0, width, height);
    return result;
  }

  async function toWebp(canvas, quality) {
    const blob = await canvas.convertToBlob({ type: "image/webp", quality });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }
    return btoa(binary);
  }

  // Keys out the green of a green-screen sheet. Returns the canvas and its pixels.
  function keyGreen(image, despillAll) {
    const width = image.width;
    const height = image.height;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const data = context.getImageData(0, 0, width, height);
    const pixels = data.data;
    // How much green beats red and blue.
    const greenLead = (i) => pixels[i * 4 + 1] - Math.max(pixels[i * 4], pixels[i * 4 + 2]);
    const isKey = (i) => pixels[i * 4 + 1] > 140 && greenLead(i) > 50;
    // Flood fill from the border and from near-pure key pixels (holes, such as inside the
    // pantograph), so dull green inside a sprite (scrubs, a striped shirt) stays.
    const background = new Uint8Array(width * height);
    const stack = [];
    for (let x = 0; x < width; x++) {
      stack.push(x, (height - 1) * width + x);
    }
    for (let y = 0; y < height; y++) {
      stack.push(y * width, y * width + width - 1);
    }
    for (let i = 0; i < width * height; i++) {
      if (pixels[i * 4 + 1] > 200 && greenLead(i) > 150) {
        stack.push(i);
      }
    }
    while (stack.length > 0) {
      const i = stack.pop();
      if (background[i] || !isKey(i)) {
        continue;
      }
      background[i] = 1;
      const x = i % width;
      if (x > 0) stack.push(i - 1);
      if (x < width - 1) stack.push(i + 1);
      if (i >= width) stack.push(i - width);
      if (i < width * (height - 1)) stack.push(i + width);
    }
    // The edge band, up to 3 px from the background, loses its green tint (despill).
    const nearEdge = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!background[y * width + x]) {
          continue;
        }
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < width && yy < height) {
              nearEdge[yy * width + xx] = 1;
            }
          }
        }
      }
    }
    for (let i = 0; i < width * height; i++) {
      if (background[i]) {
        const alpha = 1 - Math.min(1, Math.max(0, (greenLead(i) - 50) / 70));
        pixels[i * 4 + 3] = Math.round(alpha * 255);
      }
      if (despillAll || nearEdge[i] || background[i]) {
        const most = Math.max(pixels[i * 4], pixels[i * 4 + 2]);
        if (pixels[i * 4 + 1] > most) {
          pixels[i * 4 + 1] = most;
        }
      }
    }
    context.putImageData(data, 0, 0);
    return { canvas, pixels, width, height };
  }

  // Runs of indexes from 0 to count - 1 where hasPaint is true, split by gaps of at least
  // minGap indexes without paint. Each run is [first, last].
  function findRuns(count, hasPaint, minGap) {
    const runs = [];
    let start = -1;
    let gap = 0;
    for (let index = 0; index <= count; index++) {
      if (index < count && hasPaint(index)) {
        if (start < 0) start = index;
        gap = 0;
      } else if (start >= 0 && (++gap >= minGap || index === count)) {
        runs.push([start, index - gap]);
        start = -1;
        gap = 0;
      }
    }
    return runs;
  }

  return { load, resize, toWebp, keyGreen, findRuns };
}

// Runs in the browser. Keys out the green, finds the rows of sprites as runs of rows with paint
// in them, then the sprites in each row as runs of columns, and returns each sprite as WebP.
async function cutSheets({
  urls,
  unitsPerPixel,
  pxPerUnit,
  alignBase,
  despillAll,
  clearAbove,
  quality,
  helpers,
}) {
  const { load, resize, toWebp, keyGreen, findRuns } = new Function(`return (${helpers})()`)();
  const images = await Promise.all(urls.map(load));
  const keyed = images.map((image) => keyGreen(image, despillAll));
  const { width, height } = keyed[0];
  // Only after the boxes are found below, so the boxes keep their size.
  function clearAboveLines() {
    for (const sheet of keyed) {
      for (const [[x0, y0], [x1, y1]] of clearAbove) {
        for (let x = x0; x <= x1; x++) {
          const lineY = Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
          for (let y = 0; y < lineY; y++) sheet.pixels[(y * width + x) * 4 + 3] = 0;
        }
      }
      const context = sheet.canvas.getContext("2d");
      const data = context.getImageData(0, 0, width, height);
      data.data.set(sheet.pixels);
      context.putImageData(data, 0, 0);
    }
  }

  // A pixel has paint when any sheet has a solid pixel there. Rows of sprites are split by 60 or
  // more empty rows, and the sprites in a row by 20 or more empty columns.
  const isSolid = (x, y) => keyed.some((sheet) => sheet.pixels[(y * width + x) * 4 + 3] > 40);
  const rowHasPaint = (y) => {
    for (let x = 0; x < width; x += 2) {
      if (isSolid(x, y)) return true;
    }
    return false;
  };
  const boxes = [];
  for (const [rowTop, rowBottom] of findRuns(height, rowHasPaint, 60)) {
    const columnHasPaint = (x) => {
      for (let y = rowTop; y <= rowBottom; y += 2) {
        if (isSolid(x, y)) return true;
      }
      return false;
    };
    for (const [x0, x1] of findRuns(width, columnHasPaint, 20)) {
      let top = rowBottom;
      let bottom = rowTop;
      for (let y = rowTop; y <= rowBottom; y++) {
        for (let x = x0; x <= x1; x += 2) {
          if (isSolid(x, y)) {
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        }
      }
      boxes.push({ x0: x0 - 6, x1: x1 + 6, y0: top - 6, y1: bottom + 6 });
    }
  }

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

  if (clearAbove) {
    clearAboveLines();
  }

  const scale = unitsPerPixel * pxPerUnit;
  const sheets = [];
  for (const sheet of keyed) {
    const sprites = [];
    for (const box of boxes) {
      const boxWidth = box.x1 - box.x0;
      const boxHeight = box.y1 - box.y0;
      const cut = new OffscreenCanvas(boxWidth, boxHeight);
      cut
        .getContext("2d")
        .drawImage(sheet.canvas, box.x0, box.y0, boxWidth, boxHeight, 0, 0, boxWidth, boxHeight);
      const small = resize(cut, Math.round(boxWidth * scale), Math.round(boxHeight * scale));
      sprites.push({
        base64: await toWebp(small, quality),
        width: small.width,
        height: small.height,
      });
    }
    sheets.push(sprites);
  }
  return sheets;
}

// Runs in the browser. Paints the day and the night image of one panorama tile at full size: the
// painted wooden track turns into a gravel bed, metal rails go on top of it along RAIL_LINES, and
// the plain sky and margin are keyed out. Keeps them in window.panoramaTiles for finishPanorama.
// Returns the switch's swinging rails as WebP: the rail strip along a straight line, at the
// scene's size.
async function paintPanoramaTile({
  dayUrl,
  nightUrl,
  railsUrl,
  railLines,
  switchRails,
  railsUnitsPerPixel,
  ballastColors,
  moonlight,
  pxPerUnit,
  quality,
  helpers,
}) {
  const { load, resize, toWebp, keyGreen, findRuns } = new Function(`return (${helpers})()`)();
  const [day, night, railsImage] = await Promise.all([dayUrl, nightUrl, railsUrl].map(load));
  const width = day.width;
  const height = day.height;
  const mainY = switchRails.y;
  const switchRadians = (switchRails.angle * Math.PI) / 180;
  // Both places of the swinging rails: along the main track, and turned down to the side track.
  const switchLines = [
    [
      [switchRails.x, mainY],
      [switchRails.x + switchRails.length, mainY],
    ],
    [
      [switchRails.x, mainY],
      [
        switchRails.x + switchRails.length * Math.cos(switchRadians),
        mainY + switchRails.length * Math.sin(switchRadians),
      ],
    ],
  ];
  const trackLines = [...Object.values(railLines), ...switchLines];

  // Points every `step` units along a line, with the direction there in radians.
  function walk(points, step) {
    const stops = [];
    let carried = 0;
    for (let index = 1; index < points.length; index++) {
      const [x0, y0] = points[index - 1];
      const [x1, y1] = points[index];
      const length = Math.hypot(x1 - x0, y1 - y0);
      const angle = Math.atan2(y1 - y0, x1 - x0);
      let along = carried;
      while (along < length) {
        const share = along / length;
        stops.push({ x: x0 + (x1 - x0) * share, y: y0 + (y1 - y0) * share, angle });
        along += step;
      }
      carried = along - length;
    }
    return stops;
  }

  // The wooden track: light wood, much redder than the grass, found by a flood fill from the
  // rail lines. The fill stays near the lines, with square ends, so other wood (tree trunks, the
  // board's edge, the buffer stop past the end of the side track) stays.
  const dayCanvas = new OffscreenCanvas(width, height);
  dayCanvas.getContext("2d").drawImage(day, 0, 0);
  const dayPixels = dayCanvas.getContext("2d").getImageData(0, 0, width, height).data;
  const isWood = (i) => {
    const red = dayPixels[i * 4];
    return red > 110 && red - dayPixels[i * 4 + 1] > 6 && dayPixels[i * 4 + 2] > 0.12 * red;
  };
  const nearCanvas = new OffscreenCanvas(width, height);
  const nearContext = nearCanvas.getContext("2d");
  nearContext.lineWidth = 120;
  nearContext.lineCap = "butt";
  nearContext.lineJoin = "round";
  for (const line of trackLines) {
    nearContext.beginPath();
    line.forEach(([x, y], index) =>
      index === 0 ? nearContext.moveTo(x, y) : nearContext.lineTo(x, y),
    );
    nearContext.stroke();
  }
  const nearPixels = nearContext.getImageData(0, 0, width, height).data;
  const wood = new Uint8Array(width * height);
  const stack = [];
  for (const line of trackLines) {
    for (const { x, y } of walk(line, 2)) {
      if (x >= 0 && x < width) {
        stack.push(Math.round(y) * width + Math.round(x));
      }
    }
  }
  while (stack.length > 0) {
    const i = stack.pop();
    if (i < 0 || i >= width * height || wood[i] || nearPixels[i * 4 + 3] < 128 || !isWood(i)) {
      continue;
    }
    wood[i] = 1;
    const x = i % width;
    if (x > 0) stack.push(i - 1);
    if (x < width - 1) stack.push(i + 1);
    stack.push(i - width, i + width);
  }
  // A ring of 2 px around the wood blends the gravel into the grass.
  const ring = new Uint8Array(width * height);
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      if (!wood[y * width + x]) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const j = (y + dy) * width + x + dx;
          if (!wood[j]) ring[j] = 1;
        }
      }
    }
  }

  // The rails: a strip across both rails from a gap between two sleepers, swept along each line,
  // and one sleeper, stamped at even steps under them.
  const rails = keyGreen(railsImage, true);
  const railsHasPaint = (x, y) => rails.pixels[(y * rails.width + x) * 4 + 3] > 40;
  const [pieceTop, pieceBottom] = findRuns(
    rails.height,
    (y) => {
      for (let x = 0; x < rails.width; x += 4) if (railsHasPaint(x, y)) return true;
      return false;
    },
    60,
  )[0];
  // The sleepers' feet show below the near rail, so a column with paint in the bottom rows is a
  // sleeper.
  const footTop = Math.round(pieceBottom - (pieceBottom - pieceTop) * 0.12);
  const sleepers = findRuns(
    rails.width,
    (x) => {
      for (let y = footTop; y <= pieceBottom; y++) if (railsHasPaint(x, y)) return true;
      return false;
    },
    1,
  );
  const middle = Math.floor(sleepers.length / 2);
  const [sleeperLeft, sleeperRight] = sleepers[middle];
  // The rail strip: the column after this sleeper with the least paint, so only the rails.
  const paintInColumn = (x) => {
    let count = 0;
    for (let y = pieceTop; y <= pieceBottom; y++) if (railsHasPaint(x, y)) count++;
    return count;
  };
  let gapX = sleeperRight;
  for (let x = sleeperRight; x < sleepers[middle + 1][0]; x++) {
    if (paintInColumn(x) < paintInColumn(gapX)) gapX = x;
  }
  const railRows = findRuns(pieceBottom + 1, (y) => y >= pieceTop && railsHasPaint(gapX, y), 2);
  const railsMiddle = (railRows[0][0] + railRows.at(-1)[1]) / 2;
  const sleeperGap = (sleepers.at(-2)[0] - sleepers[1][0]) / (sleepers.length - 3);
  // Whole sleepers across one tile, so the tiles join without a jump.
  const sleeperStep = width / Math.round(width / (sleeperGap * railsUnitsPerPixel));

  function stamp(context, stop, sourceX, sourceWidth) {
    context.save();
    context.translate(stop.x, stop.y);
    context.rotate(stop.angle);
    context.drawImage(
      rails.canvas,
      sourceX,
      pieceTop,
      sourceWidth,
      pieceBottom - pieceTop,
      -(sourceWidth / 2) * railsUnitsPerPixel,
      -(railsMiddle - pieceTop) * railsUnitsPerPixel,
      sourceWidth * railsUnitsPerPixel,
      (pieceBottom - pieceTop) * railsUnitsPerPixel,
    );
    context.restore();
  }
  const stampRails = (context, line) => {
    for (const stop of walk(line, 0.5)) {
      stamp(context, stop, gapX - 1, 3);
    }
  };
  // The side track first, so the main track's rails lie on top near the switch. The side track's
  // sleepers start where it has left the main track, so the two never stack. The main track's
  // sleepers run on under the swinging rails.
  const railsLayer = new OffscreenCanvas(width, height);
  const railsContext = railsLayer.getContext("2d");
  const sideSleepers = walk(railLines.side, sleeperStep).filter((stop) => stop.y - mainY > 24);
  const mainSleepers = walk(
    [
      [-50, mainY],
      [width + 50, mainY],
    ],
    sleeperStep,
  ).map((stop) => ({ ...stop, x: stop.x + 50 - sleeperStep / 2 }));
  for (const stop of [...sideSleepers, ...mainSleepers]) {
    stamp(railsContext, stop, sleeperLeft - 3, sleeperRight - sleeperLeft + 6);
  }
  // The main track's rails run on past both edges, so the tiles join.
  stampRails(railsContext, railLines.side);
  stampRails(railsContext, [[-50, mainY], ...railLines.mainBefore.slice(1)]);
  stampRails(railsContext, [...railLines.mainAfter.slice(0, -1), [width + 50, mainY]]);

  // The swinging rails: the same strip along a straight line, with the rails' middle line in the
  // middle of the image.
  const halfHeight =
    Math.max(railsMiddle - pieceTop, pieceBottom - railsMiddle) * railsUnitsPerPixel;
  const switchCanvas = new OffscreenCanvas(switchRails.length, Math.ceil(2 * halfHeight));
  stampRails(switchCanvas.getContext("2d"), [
    [0, switchCanvas.height / 2],
    [switchRails.length, switchCanvas.height / 2],
  ]);
  const switchSmall = resize(
    switchCanvas,
    Math.round(switchCanvas.width * pxPerUnit),
    Math.round(switchCanvas.height * pxPerUnit),
  );
  const switchImage = {
    base64: await toWebp(switchSmall, quality),
    width: switchSmall.width,
    height: switchSmall.height,
  };

  const tile = {};
  for (const [mode, image] of [
    ["day", day],
    ["night", night],
  ]) {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const data = context.getImageData(0, 0, width, height);
    const pixels = data.data;

    // The gravel keeps the painted track's light and shade, blurred along each row so the
    // wooden joints go, with a little grain.
    const light = (i) => 0.3 * pixels[i * 4] + 0.59 * pixels[i * 4 + 1] + 0.11 * pixels[i * 4 + 2];
    let lightSum = 0;
    let woodCount = 0;
    for (let i = 0; i < width * height; i++) {
      if (wood[i]) {
        lightSum += light(i);
        woodCount++;
      }
    }
    const meanLight = lightSum / woodCount;
    const blurred = new Float32Array(width * height);
    const radius = 14;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (!wood[i] && !ring[i]) continue;
        let sum = 0;
        let count = 0;
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx;
          if (xx >= 0 && xx < width && wood[i + dx]) {
            sum += light(i + dx);
            count++;
          }
        }
        blurred[i] = count > 0 ? sum / count : meanLight;
      }
    }
    let seed = 7;
    const grain = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647 - 0.5;
    };
    const color = ballastColors[mode];
    for (let i = 0; i < width * height; i++) {
      if (!wood[i] && !ring[i]) continue;
      const shade = Math.min(1.3, Math.max(0.55, blurred[i] / meanLight)) * (1 + grain() * 0.14);
      const mix = wood[i] ? 1 : 0.5;
      for (let channel = 0; channel < 3; channel++) {
        pixels[i * 4 + channel] = Math.round(
          pixels[i * 4 + channel] * (1 - mix) + color[channel] * shade * mix,
        );
      }
    }
    context.putImageData(data, 0, 0);

    // The rails, in moonlight at night.
    let layer = railsLayer;
    if (mode === "night") {
      layer = new OffscreenCanvas(width, height);
      const layerContext = layer.getContext("2d");
      layerContext.drawImage(railsLayer, 0, 0);
      const railsData = layerContext.getImageData(0, 0, width, height);
      const railPixels = railsData.data;
      for (let i = 0; i < railPixels.length; i += 4) {
        const [r, g, b] = [railPixels[i], railPixels[i + 1], railPixels[i + 2]];
        for (let channel = 0; channel < 3; channel++) {
          const [mr, mg, mb, , offset] = moonlight[channel];
          railPixels[i + channel] = mr * r + mg * g + mb * b + offset * 255;
        }
      }
      layerContext.putImageData(railsData, 0, 0);
    }
    context.drawImage(layer, 0, 0);

    // The sky and the margin under the board are one plain color (cream by day, dark blue by
    // night). Flood fill from the border with pixels close to the corner color, with a soft edge.
    const keyedData = context.getImageData(0, 0, width, height);
    const keyedPixels = keyedData.data;
    const corner = [keyedPixels[0], keyedPixels[1], keyedPixels[2]];
    const distance = (i) =>
      Math.hypot(
        keyedPixels[i * 4] - corner[0],
        keyedPixels[i * 4 + 1] - corner[1],
        keyedPixels[i * 4 + 2] - corner[2],
      );
    const margin = new Uint8Array(width * height);
    for (let x = 0; x < width; x++) {
      stack.push(x, (height - 1) * width + x);
    }
    while (stack.length > 0) {
      const i = stack.pop();
      if (margin[i] || distance(i) > 30) {
        continue;
      }
      margin[i] = 1;
      const x = i % width;
      if (x > 0) stack.push(i - 1);
      if (x < width - 1) stack.push(i + 1);
      if (i >= width) stack.push(i - width);
      if (i < width * (height - 1)) stack.push(i + width);
    }
    for (let i = 0; i < width * height; i++) {
      if (margin[i]) {
        keyedPixels[i * 4 + 3] = Math.round(
          255 * Math.min(1, Math.max(0, (distance(i) - 12) / 18)),
        );
      }
    }
    context.putImageData(keyedData, 0, 0);
    tile[mode] = canvas;
  }
  window.panoramaTiles = [...(window.panoramaTiles ?? []), tile];
  return switchImage;
}

// Runs in the browser. The tiles were painted one by one, so where two meet, the grass can be a
// little lighter on one side. Near each seam, every row moves toward the colors both tiles have
// there, so the seam does not show. The last tile meets the first, so the track can loop. Then
// each tile shrinks to PX_PER_UNIT and returns as WebP, in the order they were painted.
async function finishPanorama({ pxPerUnit, quality, helpers }) {
  const { resize, toWebp } = new Function(`return (${helpers})()`)();
  // How many columns at an edge give its color, and how far in from the seam the change fades.
  const EDGE_COLUMNS = 24;
  const BLEND_WIDTH = 260;
  const tiles = window.panoramaTiles;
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
      results[index][mode] = {
        base64: await toWebp(small, quality),
        width: small.width,
        height: small.height,
      };
    }
  }
  return results;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const helpers = pageHelpers.toString();
  const sizes = { pxPerUnit: PX_PER_UNIT, sprites: {} };

  for (const tile of TILES) {
    const switchImage = await page.evaluate(paintPanoramaTile, {
      dayUrl: readSheet(`round3/panorama-day-tile-${tile}`),
      nightUrl: readSheet(`round3/panorama-night-tile-${tile}`),
      railsUrl: readSheet(RAILS_SHEET),
      railLines: RAIL_LINES,
      switchRails: SWITCH,
      railsUnitsPerPixel: RAILS_UNITS_PER_PIXEL,
      ballastColors: BALLAST_COLORS,
      moonlight: MOONLIGHT_MATRIX,
      pxPerUnit: PX_PER_UNIT,
      quality: SPRITE_QUALITY,
      helpers,
    });
    // The same in every tile: save it once.
    if (tile === TILES[0]) {
      saveImage("switch-rails", switchImage.base64);
      sizes.sprites["switch-rails"] = { width: switchImage.width, height: switchImage.height };
    }
  }
  const tiles = await page.evaluate(finishPanorama, {
    pxPerUnit: PX_PER_UNIT,
    quality: BACKDROP_QUALITY,
    helpers,
  });
  tiles.forEach((modes, index) => {
    for (const [mode, { base64, width, height }] of Object.entries(modes)) {
      const name = `panorama-${mode}-${TILES[index]}`;
      saveImage(name, base64);
      sizes.sprites[name] = { width, height };
    }
  });

  for (const job of JOBS) {
    const sheets = await page.evaluate(cutSheets, {
      urls: job.sheets.map(readSheet),
      unitsPerPixel: job.unitsPerPixel,
      pxPerUnit: PX_PER_UNIT,
      alignBase: Boolean(job.alignBase),
      despillAll: Boolean(job.despillAll),
      clearAbove: job.clearAbove ?? null,
      quality: SPRITE_QUALITY,
      helpers,
    });
    job.names.forEach((names, sheetIndex) => {
      if (sheets[sheetIndex].length !== names.length) {
        throw new Error(
          `${job.sheets[sheetIndex]}: found ${sheets[sheetIndex].length} sprites, expected ${names.length}.`,
        );
      }
      names.forEach((name, index) => {
        const { base64, width, height } = sheets[sheetIndex][index];
        saveImage(name, base64);
        sizes.sprites[name] = { width, height };
      });
    });
  }

  writeFileSync(path.join(OUT_FOLDER, "sizes.json"), `${JSON.stringify(sizes, null, 2)}\n`);
  console.log(`Saved ${Object.keys(sizes.sprites).length} images in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
