// Makes the app icon from the scene images: the "leave" lever on a tile of the ground felt.
// Writes PNG files in client/public/. The day version: the tab icon, the header logo (both with
// round corners) and the Home Screen icon for iPhone (a full square: iOS rounds the corners itself).
// The night version, for dark mode: the tab icon and the header logo on the night felt.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run after scripts/cut-sprites.js: node scripts/make-app-icon.js
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const SCENE_FOLDER = "client/src/assets/scene";
const OUT_FOLDER = "client/public";

// The icon is drawn once at this size, then made smaller for each file.
const MASTER_SIZE = 180;
// The painted lever fills this share of the tile's width.
const LEVER_SHARE = 0.82;
// The corner radius as a share of the size.
const CORNER_SHARE = 0.2;
const VERSIONS = [
  {
    felt: "ground-day",
    icons: [
      { name: "icon.png", size: 48, rounded: true },
      // The header shows the logo at up to 48 CSS px, so 144 px is sharp at 3x density.
      { name: "logo.png", size: 144, rounded: true },
      { name: "apple-touch-icon.png", size: 180, rounded: false },
    ],
  },
  {
    // The lever keeps its day colors: in the scene's moonlight it is too dim at 16 px.
    // iOS uses one Home Screen icon, so the night version has none.
    felt: "ground-night",
    icons: [
      { name: "icon-dark.png", size: 48, rounded: true },
      { name: "logo-dark.png", size: 144, rounded: true },
    ],
  },
];

function readScene(name) {
  const bytes = readFileSync(path.join(SCENE_FOLDER, `${name}.webp`));
  return `data:image/webp;base64,${bytes.toString("base64")}`;
}

// Runs in the browser. Returns each icon as PNG in base64.
async function drawIcons({ leverUrl, feltUrl, masterSize, leverShare, cornerShare, icons }) {
  async function load(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }
  const [lever, felt] = await Promise.all([leverUrl, feltUrl].map(load));

  // The painted part of the lever sprite: the box of its pixels that are not see-through.
  const leverCanvas = new OffscreenCanvas(lever.width, lever.height);
  leverCanvas.getContext("2d").drawImage(lever, 0, 0);
  const alpha = leverCanvas.getContext("2d").getImageData(0, 0, lever.width, lever.height).data;
  let left = lever.width;
  let right = 0;
  let top = lever.height;
  let bottom = 0;
  for (let y = 0; y < lever.height; y++) {
    for (let x = 0; x < lever.width; x++) {
      if (alpha[(y * lever.width + x) * 4 + 3] > 40) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    }
  }

  // The master: felt over the whole square (the felt piece repeats without a seam), with the
  // lever's painted box in the middle.
  const master = new OffscreenCanvas(masterSize, masterSize);
  const context = master.getContext("2d");
  context.fillStyle = context.createPattern(felt, "repeat");
  context.fillRect(0, 0, masterSize, masterSize);
  const scale = (masterSize * leverShare) / (right - left);
  const leverWidth = (right - left) * scale;
  const leverHeight = (bottom - top) * scale;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    lever,
    left,
    top,
    right - left,
    bottom - top,
    (masterSize - leverWidth) / 2,
    (masterSize - leverHeight) / 2,
    leverWidth,
    leverHeight,
  );

  const results = [];
  for (const { name, size, rounded } of icons) {
    // Halve the size in steps, then the last step to the exact size: one big step blurs less well.
    let current = master;
    while (current.width / 2 > size) {
      const half = new OffscreenCanvas(
        Math.round(current.width / 2),
        Math.round(current.width / 2),
      );
      const halfContext = half.getContext("2d");
      halfContext.imageSmoothingQuality = "high";
      halfContext.drawImage(current, 0, 0, half.width, half.height);
      current = half;
    }
    const icon = new OffscreenCanvas(size, size);
    const iconContext = icon.getContext("2d");
    if (rounded) {
      iconContext.beginPath();
      iconContext.roundRect(0, 0, size, size, size * cornerShare);
      iconContext.clip();
    }
    iconContext.imageSmoothingQuality = "high";
    iconContext.drawImage(current, 0, 0, size, size);
    const blob = await icon.convertToBlob({ type: "image/png" });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }
    results.push({ name, base64: btoa(binary) });
  }
  return results;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const saved = [];
  for (const { felt, icons } of VERSIONS) {
    const results = await page.evaluate(drawIcons, {
      leverUrl: readScene("lever-leave"),
      feltUrl: readScene(felt),
      masterSize: MASTER_SIZE,
      leverShare: LEVER_SHARE,
      cornerShare: CORNER_SHARE,
      icons,
    });
    for (const { name, base64 } of results) {
      writeFileSync(path.join(OUT_FOLDER, name), Buffer.from(base64, "base64"));
      saved.push(name);
    }
  }
  console.log(`Saved ${saved.join(", ")} in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
