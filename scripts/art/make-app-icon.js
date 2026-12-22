// Makes the app icon from the scene images: the "leave" lever.
// Writes files in client/public/: the tab icon and the header logo, both see-through, so the
// lever stands on the color behind it by day and by night, and the Home Screen icon for iPhone.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run after scripts/art/cut-sprites.js: node scripts/art/make-app-icon.js
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { helpers } from "./tools/sheet-tools.js";

const LEVER_FILE = "client/src/assets/scene/lever/leave.webp";
const OUT_FOLDER = "client/public";

// leverShare: the painted lever fills this share of the icon's width.
// The logo is a WebP, a fifth of the size of a PNG: every page loads it. The other two are PNG files,
// which each browser and phone takes as an icon.
const LOGO_QUALITY = 0.9;
const ICONS = [
  { name: "icon.png", size: 48, leverShare: 1 },
  // A page shows the logo at up to 48 CSS px, so 144 px is sharp at 3x density.
  { name: "logo.webp", size: 144, leverShare: 1 },
  // A full square in the page color of the day: iOS paints see-through pixels black, and it
  // rounds the corners itself.
  { name: "apple-touch-icon.png", size: 180, leverShare: 0.82, background: "#f6f6f6" },
];

// Runs in the browser. Returns each icon as a file in base64.
async function drawIcons({ leverUrl, icons, logoQuality, helpers }) {
  const { load, halve, toPng, toWebp } = new Function(`return (${helpers})()`)();
  const lever = await load(leverUrl);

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
    const icon = new OffscreenCanvas(size, size);
    const iconContext = icon.getContext("2d");
    if (background) {
      iconContext.fillStyle = background;
      iconContext.fillRect(0, 0, size, size);
    }
    const margin = (size - leverSize) / 2;
    iconContext.imageSmoothingQuality = "high";
    iconContext.drawImage(halve(master, leverSize), margin, margin, leverSize, leverSize);
    const isWebp = name.endsWith(".webp");
    results.push({ name, base64: await (isWebp ? toWebp(icon, logoQuality) : toPng(icon)) });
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
    logoQuality: LOGO_QUALITY,
    helpers,
  });
  for (const { name, base64 } of results) {
    writeFileSync(path.join(OUT_FOLDER, name), Buffer.from(base64, "base64"));
  }
  console.log(`Saved ${results.map(({ name }) => name).join(", ")} in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
