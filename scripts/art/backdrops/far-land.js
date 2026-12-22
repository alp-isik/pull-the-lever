// The far land of a backdrop tile, before any toy stands on it: cut off its painted sheet, joined with the other
// tiles, and with the grass of the ground on it. cut-backdrops.js runs it.

// Runs in the browser. Cuts the far land off a painted panorama: the rows above the horizon, which fade out from
// horizon[0] to horizon[1], with the plain sky keyed out. clouds: boxes around the clouds of the painting, which
// go: the sky of the scene has its own. columns: where each column of the tile comes from (country-land.js), or null
// for the land as it is painted. The tile gets the outer edges of another one (edgeUrl), up to the columns of edge,
// so any two tiles join. Makes the night version from it. Returns both, for blendSeams, placeToys and saveTiles.
export async function cutFarTile({
  url,
  edgeUrl,
  edge,
  horizon,
  landPaints,
  clouds,
  columns,
  nightLand,
  helpers,
}) {
  const { load, ramp, cleanEdges, repaint, turnLightOff } = new Function(`return (${helpers})()`)();
  // Up to this column the land goes back to its own height.
  const EDGE_SLOPE = 260;
  const image = await load(url);
  const width = image.width;
  const height = horizon[1];
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  context.drawImage(await load(edgeUrl), 0, 0);
  const edgePixels = context.getImageData(0, 0, width, height).data;
  context.drawImage(drawLand(), 0, 0);
  const pixels = context.getImageData(0, 0, width, height).data;
  for (let i = 0; i < pixels.length; i++) {
    const x = Math.floor(i / 4) % width;
    const share = ramp(Math.min(x, width - 1 - x), edge);
    pixels[i] = edgePixels[i] + (pixels[i] - edgePixels[i]) * share;
  }

  // The row where the land starts in a column: the first one that is much darker than the sky at the top.
  function findSkyline(data, x) {
    const skyBlue = data[x * 4 + 2];
    let row = 0;
    while (row < height - 1 && data[(row * width + x) * 4 + 2] > skyBlue - 90) row++;
    return row;
  }

  // The painted land without its clouds, with each column in its place. Near the outer edges, its hills go as high as
  // those of the edge sheet, or both would show where they blend. A place between two pixels gets a mix
  // of them, so a hill that moved keeps a smooth line.
  function drawLand() {
    const land = new OffscreenCanvas(width, image.height);
    const landContext = land.getContext("2d");
    landContext.drawImage(image, 0, 0);
    const [red, green, blue] = landContext.getImageData(width / 2, 0, 1, 1).data;
    landContext.fillStyle = `rgb(${red} ${green} ${blue})`;
    for (const { left, top, right, bottom } of clouds) {
      landContext.fillRect(left, top, right - left, bottom - top);
    }
    if (!columns) return land;
    const moved = new OffscreenCanvas(width, height);
    const movedContext = moved.getContext("2d");
    movedContext.fillStyle = landContext.fillStyle;
    movedContext.fillRect(0, 0, width, height);
    const source = landContext.getImageData(0, 0, width, image.height).data;
    const target = movedContext.getImageData(0, 0, width, height);
    const read = (x, y, channel) => {
      const [left, top] = [Math.floor(x), Math.floor(y)];
      const at = (column, row) =>
        source[
          (Math.min(image.height - 1, row) * width + Math.min(width - 1, column)) * 4 + channel
        ];
      const upper = at(left, top) + (at(left + 1, top) - at(left, top)) * (x - left);
      const lower = at(left, top + 1) + (at(left + 1, top + 1) - at(left, top + 1)) * (x - left);
      return upper + (lower - upper) * (y - top);
    };
    const lift = (x) => {
      const fromEdge = Math.min(x, width - 1 - x);
      const nearest = fromEdge > edge[1] ? (x < width / 2 ? edge[1] : width - 1 - edge[1]) : x;
      const { from, drop } = columns[nearest];
      const difference =
        findSkyline(edgePixels, nearest) - drop - findSkyline(source, Math.round(from));
      return difference * (1 - ramp(fromEdge, [edge[1], EDGE_SLOPE]));
    };
    columns.forEach(({ from, drop: moved }, x) => {
      const drop = moved + lift(x);
      for (let y = 0; y < height; y++) {
        for (let channel = 0; channel < 3; channel++) {
          target.data[(y * width + x) * 4 + channel] = read(
            Math.max(0, from),
            Math.max(0, y - drop),
            channel,
          );
        }
      }
    });
    movedContext.putImageData(target, 0, 0);
    return moved;
  }

  // The sky is one plain color: the middle value of each channel in the top row. Flood fill from the
  // top edge with pixels close to it, with a soft edge.
  function clearSky() {
    const skyColor = [0, 1, 2].map((channel) => {
      const row = Array.from({ length: width }, (_, x) => pixels[x * 4 + channel]);
      return row.sort((a, b) => a - b)[Math.floor(width / 2)];
    });
    const distance = (i) =>
      Math.hypot(...skyColor.map((value, channel) => pixels[i * 4 + channel] - value));
    const sky = new Uint8Array(width * height);
    const stack = Array.from({ length: width }, (_, x) => x);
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
    sky.forEach((isSky, i) => {
      pixels[i * 4 + 3] = isSky ? 255 * ramp(distance(i), [18, 30]) : 255;
    });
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
  // Else a thin line of the old sky shows around the hills.
  cleanEdges(sheet);
  repaint(sheet, landPaints);
  const day = drawFaded(pixels);
  turnLightOff(sheet, nightLand);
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
