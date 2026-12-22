// The shared parts of the scripts that make the pictures (cut-sprites.js, cut-toy-parts.js,
// make-app-icon.js): reading a sheet from art-source/raw/ (not in git), and the pixel helpers for the
// browser.
import { readFileSync } from "node:fs";
import path from "node:path";
import { paintHelpers } from "./paint-tools.js";

const RAW_FOLDER = "art-source/raw";

export function readSheet(name) {
  const bytes = readFileSync(path.join(RAW_FOLDER, `${name}.png`));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

// Runs in the browser: the shared helpers, as one function that returns them.
function pageHelpers() {
  async function load(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }

  // Halves the size in steps until it is less than twice this width: one big step blurs less well
  // and can skip pixels.
  function halve(canvas, width) {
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
    return current;
  }

  function resize(canvas, width, height) {
    const result = new OffscreenCanvas(width, height);
    const context = result.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(halve(canvas, width), 0, 0, width, height);
    return result;
  }

  // The file of a canvas in base64. options: the type of the file and its quality.
  async function toBase64(canvas, options) {
    const blob = await canvas.convertToBlob(options);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    }
    return btoa(binary);
  }

  const toWebp = (canvas, quality) => toBase64(canvas, { type: "image/webp", quality });
  const toPng = (canvas) => toBase64(canvas, { type: "image/png" });

  // Keys out the green of a green-screen sheet. Returns the canvas and its pixels.
  // minLead: how much green must beat red and blue in the background. A sheet with light green
  // clothes needs more than the default, or the key eats holes in them.
  function keyGreen(image, despillAll, minLead = 50) {
    const width = image.width;
    const height = image.height;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const data = context.getImageData(0, 0, width, height);
    const pixels = data.data;
    // How much green beats red and blue.
    const greenLead = (i) => pixels[i * 4 + 1] - Math.max(pixels[i * 4], pixels[i * 4 + 2]);
    const hasGreen = (i, lead) => pixels[i * 4 + 1] > 140 && greenLead(i) > lead;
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
      if (background[i] || !hasGreen(i, minLead)) {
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
      if (background[i] || (nearEdge[i] && hasGreen(i, 50))) {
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

  // The box of paint of each sprite on a sheet, in reading order. isSolid(x, y): the pixel has
  // paint. Rows of sprites are split by 50 or more empty rows, and the sprites in a row by 20 or
  // more empty columns.
  function findBoxes(width, height, isSolid, columnGap = 20) {
    const rowHasPaint = (y) => {
      for (let x = 0; x < width; x += 2) {
        if (isSolid(x, y)) return true;
      }
      return false;
    };
    const boxes = [];
    for (const [rowTop, rowBottom] of findRuns(height, rowHasPaint, 50)) {
      const columnHasPaint = (x) => {
        for (let y = rowTop; y <= rowBottom; y += 2) {
          if (isSolid(x, y)) return true;
        }
        return false;
      };
      for (const [x0, x1] of findRuns(width, columnHasPaint, columnGap)) {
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
        boxes.push({ x0, x1, y0: top, y1: bottom });
      }
    }
    return boxes;
  }

  // The outline of one side of a sprite ("left" or "right"), from its top down: the furthest x with
  // paint in each band of rows, or null for a band without paint. band: how many rows.
  function getEdge(canvas, side, band) {
    const { width, height } = canvas;
    const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
    const edge = [];
    for (let top = 0; top < height; top += band) {
      const painted = [];
      for (let i = top * width; i < Math.min(top + band, height) * width; i++) {
        if (data[i * 4 + 3] > 128) painted.push(i % width);
      }
      const furthest = side === "left" ? Math.min(...painted) : Math.max(...painted) + 1;
      edge.push(painted.length > 0 ? furthest : null);
    }
    return edge;
  }

  // A random number from 0 to 1 that is the same in each run for the same seed (mulberry32).
  function makeRandom(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let mixed = Math.imul(state ^ (state >>> 15), state | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  // One blade of grass, in units from its root: a thin leaf that bends a little and narrows to its tip. Its root
  // fades out, so it grows out of the grass. blade: { x, y, length, width, lean, color }, lean in degrees.
  // scale: the pixels in a unit. shade: how light the root and the tip are, times the color. rootFade: the
  // share of the blade where its root fades out.
  function paintBlade(
    context,
    { x, y, length, width, lean, color },
    scale,
    { shade: [rootShade, tipShade], rootFade },
  ) {
    const angle = (lean * Math.PI) / 180;
    const [rootX, rootY] = [x * scale, y * scale];
    const tip = [
      rootX + Math.sin(angle) * length * scale,
      rootY - Math.cos(angle) * length * scale,
    ];
    const bend = [rootX + Math.sin(angle) * length * scale * 0.3, rootY - length * scale * 0.55];
    const half = (width * scale) / 2;
    const toCss = (shade, alpha) =>
      `rgb(${color.map((value) => Math.min(255, value * shade)).join(" ")} / ${alpha})`;
    const gradient = context.createLinearGradient(rootX, rootY, ...tip);
    gradient.addColorStop(0, toCss(rootShade, 0));
    gradient.addColorStop(rootFade, toCss(rootShade, 1));
    gradient.addColorStop(1, toCss(tipShade, 1));
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(rootX - half, rootY);
    context.quadraticCurveTo(bend[0] - half / 2, bend[1], ...tip);
    context.quadraticCurveTo(bend[0] + half / 2, bend[1], rootX + half, rootY);
    context.closePath();
    context.fill();
  }

  return {
    load,
    halve,
    resize,
    toWebp,
    toPng,
    keyGreen,
    findBoxes,
    getEdge,
    makeRandom,
    paintBlade,
  };
}

// Both sets of helpers as one piece of code, to pass to the browser.
export const helpers = `() => ({ ...(${pageHelpers})(), ...(${paintHelpers})() })`;
