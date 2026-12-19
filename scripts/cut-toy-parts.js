// Makes the pictures of the painted toy parts around the scene from the sheets in
// art-source/raw/round10/ (not in git): the wooden sign, the answer card (the same sign with a darker
// rim) and the picked answer (with a blue rim), each for day and night, and the sun and the moon of the
// theme switch. Saves them as WebP in client/src/assets/toy/. CSS draws the buttons.
// The browser cuts a sign in 9 parts and stretches them (border-image in client/src/toy.css), so only
// the corners of a picture matter: the script takes the long middle out.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run: node scripts/cut-toy-parts.js
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { SIGN_COLORS } from "./palette.js";
import { helpers, readSheet } from "./sheet-tools.js";

const OUT_FOLDER = "client/src/assets/toy";
const QUALITY = 0.9;

// Pixels of a picture per pixel of its sheet. A corner of 22 CSS px gets 56 px, so it is sharp on a
// screen with 2 or 3 pixels per CSS px.
const SIGN_SCALE = 0.55;
const KNOB_SIZE = 120;

// Runs in the browser. Cuts the 2 sheets and returns each picture as WebP in base64, by name.
async function cutToyParts({ urls, signScale, knobSize, signColors, quality, helpers }) {
  const { load, resize, toWebp, keyGreen, findBoxes } = new Function(`return (${helpers})()`)();
  const pictures = {};

  // How many pixels go off around each part: they still have some green in them.
  const TRIM = 2;

  // The painted parts of a sheet in reading order, each as a canvas of its own.
  async function cutSheet(url) {
    const { canvas, pixels, width, height } = keyGreen(await load(url), true);
    const isSolid = (x, y) => pixels[(y * width + x) * 4 + 3] > 128;
    return findBoxes(width, height, isSolid).map(({ x0, x1, y0, y1 }) => {
      const part = new OffscreenCanvas(x1 - x0 + 1 - 2 * TRIM, y1 - y0 + 1 - 2 * TRIM);
      const context = part.getContext("2d");
      context.drawImage(canvas, -x0 - TRIM, -y0 - TRIM);
      // Only what is inside the part moved to each of the 4 corners stays.
      context.globalCompositeOperation = "destination-in";
      for (const [moveX, moveY] of [
        [-TRIM, -TRIM],
        [TRIM, -TRIM],
        [-TRIM, TRIM],
        [TRIM, TRIM],
      ]) {
        context.drawImage(canvas, -x0 - TRIM + moveX, -y0 - TRIM + moveY);
      }
      return part;
    });
  }

  // A copy of a part with each pixel changed by paint(color, x, y), which returns the new color.
  // The see-through part of a pixel stays.
  function repaint(part, paint) {
    const copy = new OffscreenCanvas(part.width, part.height);
    const data = part.getContext("2d").getImageData(0, 0, part.width, part.height);
    const pixels = data.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const index = i / 4;
      const color = [pixels[i], pixels[i + 1], pixels[i + 2]];
      const painted = paint(color, index % part.width, Math.floor(index / part.width));
      pixels.set(painted, i);
    }
    copy.getContext("2d").putImageData(data, 0, 0);
    return copy;
  }

  const limit = (value) => Math.min(1, Math.max(0, value));
  const getLight = ([red, green, blue]) => 0.3 * red + 0.59 * green + 0.11 * blue;
  const mix = (from, to, share) =>
    from.map((value, channel) => value * (1 - share) + to[channel] * share);
  const shade = (color, factor) => color.map((value) => value * factor);
  const readHex = (hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

  // Keeps left pixels from the left end and right from the right end. The join lies in the plain
  // middle, and blends over blend pixels.
  function shorten(part, left, right, blend) {
    const { width, height } = part;
    const short = new OffscreenCanvas(left + right - blend, height);
    const context = short.getContext("2d");
    context.drawImage(part, width - right, 0, right, height, left - blend, 0, right, height);
    const fade = new OffscreenCanvas(left, height);
    const fadeContext = fade.getContext("2d");
    fadeContext.drawImage(part, 0, 0);
    const gradient = fadeContext.createLinearGradient(left - blend, 0, left, 0);
    gradient.addColorStop(0, "#000");
    gradient.addColorStop(1, "transparent");
    fadeContext.globalCompositeOperation = "destination-in";
    fadeContext.fillStyle = gradient;
    fadeContext.fillRect(0, 0, left, height);
    context.drawImage(fade, 0, 0);
    return short;
  }

  async function save(name, part, scale) {
    const small = resize(part, Math.round(part.width * scale), Math.round(part.height * scale));
    pictures[name] = await toWebp(small, quality);
  }

  // The middle color of the face of a sign.
  function getFaceColor({ width, height, canvas }) {
    const { data } = canvas.getContext("2d").getImageData(120, 60, width - 240, height - 160);
    return [0, 1, 2].map((channel) => {
      const values = [];
      for (let i = channel; i < data.length; i += 4 * 7) values.push(data[i]);
      return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
    });
  }

  // The painted face has faint spots: one plain color hides where it is stretched. The soft shadow
  // next to the rim gets the same change. newFace: the new color of the face, or null.
  function paintFace(sign, newFace) {
    const { width, height } = sign;
    const face = getFaceColor({ width, height, canvas: sign });
    const change = face.map((value, channel) => (newFace ? newFace[channel] / value : 1));
    return repaint(sign, (color, x, y) => {
      const isInside = x > 34 && x < width - 34 && y > 34 && y < height - 60;
      const isFace = color.every((value, channel) => Math.abs(value - face[channel]) < 16);
      const shown = isInside && isFace ? face : color;
      return shown.map((value, channel) => value * change[channel]);
    });
  }

  // Gives the rim and the lower edge of a sign another paint. The grain of the wood stays.
  // contrast: how strong the light and the shade of the wood stay. 1 is as painted.
  function paintRim(sign, rimColor, contrast) {
    const { width, height } = sign;
    // The inner side of the rim: a box with round corners, in pixels of the part.
    const inner = { left: 20, right: width - 20, top: 21, bottom: height - 45, radius: 58 };
    const getLightAt = (data, i) => getLight([data[i], data[i + 1], data[i + 2]]);
    const { data } = sign.getContext("2d").getImageData(200, 5, 200, 11);
    const lights = [];
    for (let i = 0; i < data.length; i += 4) lights.push(getLightAt(data, i));
    const rimLight = lights.sort((a, b) => a - b)[Math.floor(lights.length / 2)];
    return repaint(sign, (color, x, y) => {
      const { left, right, top, bottom, radius } = inner;
      const outX = Math.max(left + radius - x, x - (right - radius), 0);
      const outY = Math.max(top + radius - y, y - (bottom - radius), 0);
      const rimShare = limit(Math.hypot(outX, outY) - radius + 0.5);
      return mix(color, shade(rimColor, (getLight(color) / rimLight) ** contrast), rimShare);
    });
  }

  const signs = await cutSheet(urls.signs);
  for (const [index, mode] of ["day", "night"].entries()) {
    const { face, rims } = signColors[mode];
    const sign = paintFace(signs[index], face && readHex(face));
    for (const [name, rimColor] of Object.entries(rims)) {
      // At night the painted wood has deep shades: softer ones keep the light rims light.
      const contrast = mode === "night" && name !== "picked" ? 0.62 : 1;
      const painted = rimColor === null ? sign : paintRim(sign, readHex(rimColor), contrast);
      await save(`${name}-${mode}`, shorten(painted, 480, 160, 40), signScale);
    }
  }

  const knobs = await cutSheet(urls.knobs);
  for (const [index, name] of ["sun", "moon"].entries()) {
    const knob = knobs[index];
    const side = Math.max(knob.width, knob.height);
    const square = new OffscreenCanvas(side, side);
    square.getContext("2d").drawImage(knob, (side - knob.width) / 2, (side - knob.height) / 2);
    await save(name, square, knobSize / side);
  }
  return pictures;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const pictures = await page.evaluate(cutToyParts, {
    urls: {
      signs: readSheet("round10/toy-signs"),
      knobs: readSheet("round10/toy-switch"),
    },
    signScale: SIGN_SCALE,
    knobSize: KNOB_SIZE,
    signColors: SIGN_COLORS,
    quality: QUALITY,
    helpers,
  });
  mkdirSync(OUT_FOLDER, { recursive: true });
  for (const [name, base64] of Object.entries(pictures)) {
    writeFileSync(path.join(OUT_FOLDER, `${name}.webp`), Buffer.from(base64, "base64"));
  }
  console.log(`Saved ${Object.keys(pictures).length} pictures in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
