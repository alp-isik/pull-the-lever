// Makes the scene images for the Play page from the painted sheets in art-source/raw/ (not in git):
// cuts each green-screen sheet into sprites, keys out the backdrop's plain margin, and saves
// everything as WebP in client/src/assets/scene/, with the sprite sizes in sizes.json.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run: node scripts/cut-sprites.js
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const RAW_FOLDER = "art-source/raw";
const OUT_FOLDER = "client/src/assets/scene";

// Image pixels per scene unit. A scene unit is one pixel of the painted backdrop (2172 x 724).
// The widest scene on a laptop shows about 0.43 CSS px per unit, so 0.9 is 2x for sharp screens.
const PX_PER_UNIT = 0.9;

// Each job: sheets that share one cut layout (the same sprites in the same places), the sprite
// names left to right for each sheet, and how many scene units one sheet pixel is.
// alignBase: the sprites share one box, lined up on their bases, so they can swap in place.
// despillAll: the sprite has no real green, so take green out of every pixel, not only the edges.
const JOBS = [
  {
    sheets: ["tram-angles"],
    names: [["tram-0", "tram-15", "tram-30", "tram-45"]],
    unitsPerPixel: 0.55,
    despillAll: true,
  },
  {
    sheets: ["lever-pair"],
    names: [["lever-leave", "lever-pull"]],
    unitsPerPixel: 0.3,
    alignBase: true,
    despillAll: true,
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
];

// The two backdrops. The painted wire over the bend sits too low for the tram's pantograph, so it
// is painted out here, with pixels from the same backdrop painted without wires (patch), and the
// scene draws its own wire (see geometry.js). patchShiftY: how far the patch sheet sits lower.
// BEND_WIRE: points along the painted wire, in backdrop pixels.
const BACKDROPS = [
  { sheet: "bg-day-wire-b", patch: "bg-day", patchShiftY: 0, name: "bg-day" },
  { sheet: "bg-night-wire-b", patch: "bg-night", patchShiftY: 1, name: "bg-night" },
];
const BEND_WIRE = [
  [752, 284],
  [775, 287],
  [800, 291],
  [825, 297],
  [850, 305],
  [875, 316],
  [900, 328],
  [925, 342],
  [950, 356],
  [975, 368],
  [1000, 379],
  [1025, 388],
  [1050, 395],
  [1075, 401],
  [1100, 405],
  [1125, 407],
  [1150, 409],
  [1180, 410],
];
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

  return { load, resize, toWebp };
}

// Runs in the browser. Keys out the green, finds the sprites as runs of columns with paint in
// them, and returns each sprite as WebP.
async function cutSheets({
  urls,
  unitsPerPixel,
  pxPerUnit,
  alignBase,
  despillAll,
  quality,
  helpers,
}) {
  const { load, resize, toWebp } = new Function(`return (${helpers})()`)();
  const images = await Promise.all(urls.map(load));
  const width = images[0].width;
  const height = images[0].height;

  const keyed = images.map((image) => {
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
    return { canvas, pixels };
  });

  // A column has paint when any sheet has a solid pixel in it. A sprite is a run of such columns
  // between gaps of 20 or more empty columns.
  const isSolid = (x, y) => keyed.some((sheet) => sheet.pixels[(y * width + x) * 4 + 3] > 40);
  const columnHasPaint = [];
  for (let x = 0; x < width; x++) {
    let found = false;
    for (let y = 0; y < height && !found; y += 2) {
      found = isSolid(x, y);
    }
    columnHasPaint.push(found);
  }
  const runs = [];
  let start = -1;
  let gap = 0;
  for (let x = 0; x <= width; x++) {
    if (x < width && columnHasPaint[x]) {
      if (start < 0) start = x;
      gap = 0;
    } else if (start >= 0 && (++gap >= 20 || x === width)) {
      runs.push([start, x - gap]);
      start = -1;
      gap = 0;
    }
  }
  const boxes = runs.map(([x0, x1]) => {
    let top = height;
    let bottom = 0;
    for (let y = 0; y < height; y++) {
      for (let x = x0; x <= x1; x += 2) {
        if (isSolid(x, y)) {
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
    }
    return { x0: x0 - 6, x1: x1 + 6, y0: top - 6, y1: bottom + 6 };
  });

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

// Runs in the browser. Paints out the bend wire, keys out the plain margin around the painted
// world (flood fill from the border), and shrinks the backdrop to PX_PER_UNIT.
async function makeBackdrop({ url, patchUrl, patchShiftY, bendWire, pxPerUnit, quality, helpers }) {
  const { load, resize, toWebp } = new Function(`return (${helpers})()`)();
  const [image, patchImage] = await Promise.all([load(url), load(patchUrl)]);
  const width = image.width;
  const height = image.height;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, width, height);
  const pixels = data.data;
  const patchCanvas = new OffscreenCanvas(width, height);
  patchCanvas.getContext("2d").drawImage(patchImage, 0, 0);
  const patch = patchCanvas.getContext("2d").getImageData(0, 0, width, height).data;
  const brightness = (x, y) => {
    const i = (y * width + x) * 4;
    return (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
  };

  // Find the wire in each column: near the guide line, the pixel that differs most from the pixels
  // 5 px above and below it.
  const wireY = new Map();
  for (let x = bendWire[0][0]; x <= bendWire.at(-1)[0]; x++) {
    const after = bendWire.findIndex(([pointX]) => pointX >= x);
    const [x0, y0] = bendWire[Math.max(0, after - 1)];
    const [x1, y1] = bendWire[after];
    const guideY = Math.round(x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
    let bestY = guideY;
    let bestDifference = -1;
    for (let y = guideY - 6; y <= guideY + 6; y++) {
      const difference = Math.abs(
        brightness(x, y) - (brightness(x, y - 5) + brightness(x, y + 5)) / 2,
      );
      if (difference > bestDifference) {
        bestDifference = difference;
        bestY = y;
      }
    }
    wireY.set(x, bestY);
  }
  // Over a band of 4 px on each side of the wire, take the patch's pixels, with a soft edge of 2 px
  // more. The middle of 7 columns smooths out a column that found a wrong pixel.
  for (const x of wireY.keys()) {
    const nearby = [];
    for (let dx = -3; dx <= 3; dx++) {
      if (wireY.has(x + dx)) {
        nearby.push(wireY.get(x + dx));
      }
    }
    nearby.sort((a, b) => a - b);
    const middleY = nearby[Math.floor(nearby.length / 2)];
    for (let y = middleY - 6; y <= middleY + 6; y++) {
      const weight = Math.abs(y - middleY) <= 4 ? 1 : (7 - Math.abs(y - middleY)) / 3;
      const i = (y * width + x) * 4;
      const patchIndex = ((y + patchShiftY) * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        pixels[i + channel] = Math.round(
          pixels[i + channel] * (1 - weight) + patch[patchIndex + channel] * weight,
        );
      }
    }
  }

  // The margin is one plain color (cream by day, dark blue by night). Flood fill from the border
  // with pixels close to the corner color, with a soft edge.
  const corner = [pixels[0], pixels[1], pixels[2]];
  const distance = (i) =>
    Math.hypot(
      pixels[i * 4] - corner[0],
      pixels[i * 4 + 1] - corner[1],
      pixels[i * 4 + 2] - corner[2],
    );
  const margin = new Uint8Array(width * height);
  const stack = [];
  for (let x = 0; x < width; x++) {
    stack.push(x, (height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    stack.push(y * width, y * width + width - 1);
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
      pixels[i * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, (distance(i) - 12) / 18)));
    }
  }
  context.putImageData(data, 0, 0);
  const small = resize(canvas, Math.round(width * pxPerUnit), Math.round(height * pxPerUnit));
  return { base64: await toWebp(small, quality), width: small.width, height: small.height };
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const helpers = pageHelpers.toString();
  const sizes = { pxPerUnit: PX_PER_UNIT, sprites: {} };

  for (const backdrop of BACKDROPS) {
    const result = await page.evaluate(makeBackdrop, {
      url: readSheet(backdrop.sheet),
      patchUrl: readSheet(backdrop.patch),
      patchShiftY: backdrop.patchShiftY,
      bendWire: BEND_WIRE,
      pxPerUnit: PX_PER_UNIT,
      quality: BACKDROP_QUALITY,
      helpers,
    });
    saveImage(backdrop.name, result.base64);
    sizes.sprites[backdrop.name] = { width: result.width, height: result.height };
  }

  for (const job of JOBS) {
    const sheets = await page.evaluate(cutSheets, {
      urls: job.sheets.map(readSheet),
      unitsPerPixel: job.unitsPerPixel,
      pxPerUnit: PX_PER_UNIT,
      alignBase: Boolean(job.alignBase),
      despillAll: Boolean(job.despillAll),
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
