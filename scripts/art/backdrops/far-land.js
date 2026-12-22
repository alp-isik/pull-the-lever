// The far land of a backdrop tile, before any toy stands on it: cut off its painted sheet, joined with the other
// tiles, and with the grass of the ground on it. cut-backdrops.js runs it.

// Runs in the browser. Cuts the far land off a panorama tile: the rows above the horizon, which
// fade out from horizon[0] to horizon[1], with the plain sky keyed out. A city's tile first gets the
// outer edges of a hills tile (edgeUrl), up to the columns of edge. Makes the night version from it.
// Returns both, for blendSeams, placeToys and saveTiles.
export async function cutFarTile({
  url,
  edgeUrl,
  edge,
  horizon,
  landPaints,
  cloudPaints,
  clouds,
  hasClouds = true,
  windows,
  windowPaints,
  skyHoles,
  nightLand,
  helpers,
}) {
  const { load, toOklch, ramp, isInBoxes, cleanEdges, repaint, turnLightOff } = new Function(
    `return (${helpers})()`,
  )();
  // Where a cloud begins, as a share of how colorful the sky is.
  const CLOUD_EDGE = [1.15, 1.4];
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
    const cloudChromas = CLOUD_EDGE.map((share) => share * skyChroma);
    const alphas = new Uint8ClampedArray(width * height).fill(255);
    for (let i = 0; i < width * height; i++) {
      if (isInBoxes(clouds, i % width, Math.floor(i / width))) {
        alphas[i] = hasClouds
          ? 255 * ramp(toOklch(pixels.subarray(i * 4, i * 4 + 3)).chroma, cloudChromas)
          : 0;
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
  repaint(sheet, landPaints);
  repaint(sheet, cloudPaints, clouds);
  const lit = pixels.slice();
  repaint(sheet, windowPaints, windows);
  const day = drawFaded(pixels);
  pixels.set(lit);
  turnLightOff(sheet, nightLand, windows);
  return { day, night: drawFaded(pixels) };
}

// Runs in the browser. The tiles were painted one by one, so where two meet, the grass can be a
// little lighter on one side. Near each seam, every row moves toward the colors both tiles have
// there, so the seam does not show. The last tile meets the first, so the track can loop. It runs on
// the land before the toys, so a toy at the edge keeps its colors.
export function blendSeams(tiles) {
  // How many columns at an edge give its color, and how far in from the seam the change fades.
  const EDGE_COLUMNS = 24;
  const BLEND_WIDTH = 260;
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
  }
}

// Runs in the browser. Gives the grass of the land the blades and the waves of sun and shade of the ground,
// but smaller, so it looks like the same grass further away. Each grass pixel takes the light and dark of
// that grass, by day and by night, and keeps its own color, which is the one of the ground already
// (GROUND_COLOR). The day picture says which pixels are grass: only its hues and its light, not water, stone or
// a tree in the shade. rows: from the first row on, fully from the second. grassUrls: the far grass by day and
// by night (ground.js). It repeats a whole number of times across a tile. left: its column at the tile's left
// edge. Every tile gets the same, so the outer edges of all tiles still join.
export async function growGrass(tile, { grassUrls, rows, left, grass, helpers }) {
  const { load, toOklch, ramp } = new Function(`return (${helpers})()`)();
  const { width, height } = tile.day;
  const read = (canvas) => canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
  const day = read(tile.day).data;
  const shares = new Float32Array(width * height);
  const [hueFrom, hueFull, hueEnd, hueTo] = grass.hues;
  for (let y = Math.floor(rows[0]); y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      if (day[at * 4 + 3] === 0) continue;
      const { light, chroma, hue } = toOklch(day.subarray(at * 4, at * 4 + 3));
      shares[at] =
        ramp(y, rows) *
        ramp(hue, [hueFrom, hueFull]) *
        ramp(-hue, [-hueTo, -hueEnd]) *
        ramp(chroma, grass.colorful) *
        ramp(light, grass.light);
    }
  }
  for (const mode of ["day", "night"]) {
    const image = await load(grassUrls[mode]);
    const canvas = new OffscreenCanvas(image.width, image.height);
    canvas.getContext("2d").drawImage(image, 0, 0);
    const far = read(canvas).data;
    const mean = [0, 1, 2].map(
      (channel) =>
        far.reduce((sum, value, i) => (i % 4 === channel ? sum + value : sum), 0) /
        (image.width * image.height),
    );
    const data = read(tile[mode]);
    const pixels = data.data;
    shares.forEach((share, at) => {
      if (share === 0) return;
      const x = ((at % width) + left) % image.width;
      const y = Math.floor(at / width) % image.height;
      const farAt = (y * image.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const factor = far[farAt + channel] / mean[channel];
        pixels[at * 4 + channel] *= 1 + share * (factor - 1);
      }
    });
    tile[mode].getContext("2d").putImageData(data, 0, 0);
  }
}
