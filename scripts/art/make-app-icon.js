// Makes the app icon from the scene images: the "leave" lever.
// Writes PNG files in client/public/: the tab icon and the header logo, both see-through, so the
// lever stands on the color behind it by day and by night, and the Home Screen icon for iPhone.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run after scripts/art/cut-sprites.js: node scripts/art/make-app-icon.js
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const LEVER_FILE = "client/src/assets/scene/lever/leave.webp";
const OUT_FOLDER = "client/public";

// leverShare: the painted lever fills this share of the icon's width.
const ICONS = [
  { name: "icon.png", size: 48, leverShare: 1 },
  // The header shows the logo at up to 48 CSS px, so 144 px is sharp at 3x density.
  { name: "logo.png", size: 144, leverShare: 1 },
  // A full square in the page color of the day: iOS paints see-through pixels black, and it
  // rounds the corners itself.
  { name: "apple-touch-icon.png", size: 180, leverShare: 0.82, background: "#f6f6f6" },
];

// Runs in the browser. Returns each icon as PNG in base64.
async function drawIcons({ leverUrl, icons }) {
  const lever = new Image();
  lever.src = leverUrl;
  await lever.decode();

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

  // The lever in the middle of a see-through square that is as wide as the lever.
  const masterSize = Math.max(right - left, bottom - top);
  const master = new OffscreenCanvas(masterSize, masterSize);
  master
    .getContext("2d")
    .drawImage(
      lever,
      Math.round((masterSize - left - right) / 2),
      Math.round((masterSize - top - bottom) / 2),
    );

  const results = [];
  for (const { name, size, leverShare, background } of icons) {
    const leverSize = size * leverShare;
    // Halve the size in steps, then the last step to the exact size: one big step blurs less well.
    let current = master;
    while (current.width / 2 > leverSize) {
      const halfSize = Math.round(current.width / 2);
      const half = new OffscreenCanvas(halfSize, halfSize);
      const halfContext = half.getContext("2d");
      halfContext.imageSmoothingQuality = "high";
      halfContext.drawImage(current, 0, 0, halfSize, halfSize);
      current = half;
    }
    const icon = new OffscreenCanvas(size, size);
    const iconContext = icon.getContext("2d");
    if (background) {
      iconContext.fillStyle = background;
      iconContext.fillRect(0, 0, size, size);
    }
    const margin = (size - leverSize) / 2;
    iconContext.imageSmoothingQuality = "high";
    iconContext.drawImage(current, margin, margin, leverSize, leverSize);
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
  const lever = readFileSync(LEVER_FILE).toString("base64");
  const results = await page.evaluate(drawIcons, {
    leverUrl: `data:image/webp;base64,${lever}`,
    icons: ICONS,
  });
  for (const { name, base64 } of results) {
    writeFileSync(path.join(OUT_FOLDER, name), Buffer.from(base64, "base64"));
  }
  console.log(`Saved ${results.map(({ name }) => name).join(", ")} in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
