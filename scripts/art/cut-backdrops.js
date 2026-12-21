// Makes the backdrops of the scene, 3 tiles each: cuts the far land off the painted hills, and builds each
// city out of single painted toys on an empty land (cities.js). Also the quay end that closes the water
// where a tile of a city with water meets one without, after a derail, and the border between each
// backdrop and the grass band (cut-borders.js). cut-sprites.js runs it.
// The pixel work runs in the browser.
import { HORIZON, SCENE_HEIGHT } from "../../client/src/components/scene/geometry.js";
import {
  CITIES,
  CITY_GROUND,
  CITY_LAND,
  CITY_PLANTS,
  CITY_QUALITY,
  EDGE_TREES,
  TOY_FACTS,
} from "./cities.js";
import { getJoinEnd, isSameWater, layOutCity } from "./city-layout.js";
import { cutBorders } from "./cut-borders.js";
import {
  CLOUD_PAINTS,
  FAR_AIR,
  HAZE,
  LAND_GRASS,
  LAND_PAINTS,
  NIGHT_LAND,
  TOY_SHADOW,
  WHITE_PAINTS,
  WINDOW_PAINTS,
} from "./palette.js";
import { BACKDROP_EDGE, BACKDROP_QUALITY, GROUND, HILLS, PX_PER_UNIT } from "./sheet-map.js";
import { helpers, readSheet } from "./sheet-tools.js";

// The rows where the grass of the land gets the felt's blades (feltGrass): in front of the trees of the
// hills, which are part of their painting. A city's land gets them before its toys stand on it.
const FELT_ROWS = [200, 235];
// The ground starts half the stage's height above it (scene.css: .scene-ground), and each tile starts at
// a whole number of felt pieces from the stage's left edge. So this felt pixel lies at a tile's top left.
const FELT_ORIGIN = { x: 0, y: (SCENE_HEIGHT / 2) % GROUND.height };

// Runs in the browser. Cuts the far land off a panorama tile: the rows above the horizon, which
// fade out from horizon[0] to horizon[1], with the plain sky keyed out. A city's tile first gets the
// outer edges of a hills tile (edgeUrl), up to the columns of edge. Makes the night version from it.
// Returns both, for blendSeams, placeToys and saveTiles.
async function cutFarTile({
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

// Runs in the browser. Builds a city on a land tile: fades the land out at the horizon, and draws each toy
// on both versions of it, from far to near. urls: the picture of each toy by its name.
async function placeToys(
  tile,
  { toys, urls, horizon, landPaints, whitePaints, windowPaints, nightLand, haze, shadow, helpers },
) {
  const { load, resize, ramp, repaint, turnLightOff } = new Function(`return (${helpers})()`)();

  // Only the windows are this light and this yellow. The walls are darker or more orange.
  const getGlow = ({ light, chroma, hue }) =>
    ramp(light, [0.88, 0.94]) * ramp(chroma, [0.07, 0.1]) * ramp(hue, [90, 96]);

  // Makes one end of a toy round: the left or the right.
  function roundEnd(context, side, width, height) {
    const radius = height / 2;
    context.globalCompositeOperation = "destination-in";
    context.beginPath();
    context.roundRect(
      0,
      0,
      width,
      height,
      side === "left" ? [radius, 0, 0, radius] : [0, radius, radius, 0],
    );
    context.fill();
  }

  // Fades a toy out toward its sides. fades: how far for top, left or right, as a share of the toy.
  function fadeSides(context, fades, width, height) {
    const getLines = {
      top: (share) => [
        [0, 0, 0, height * share],
        [0, 0, width, height * share],
      ],
      left: (share) => [
        [0, 0, width * share, 0],
        [0, 0, width * share, height],
      ],
      right: (share) => [
        [width, 0, width * (1 - share), 0],
        [width * (1 - share), 0, width * share, height],
      ],
    };
    context.globalCompositeOperation = "destination-out";
    for (const [side, share] of Object.entries(fades)) {
      const [line, box] = getLines[side](share);
      const fade = context.createLinearGradient(...line);
      fade.addColorStop(0, "rgb(0 0 0)");
      fade.addColorStop(1, "rgb(0 0 0 / 0)");
      context.fillStyle = fade;
      context.fillRect(...box);
    }
  }

  // Clears the painted water on one side of a toy, so the water under it shows. Only water is this
  // much more green and blue than red.
  function clearWater({ canvas, pixels, width, height }, { side, share }) {
    const [from, to] = side === "left" ? [0, width * share] : [width * (1 - share), width];
    for (let y = 0; y < height; y++) {
      for (let x = Math.floor(from); x < to; x++) {
        const i = (y * width + x) * 4;
        const blueness = Math.min(pixels[i + 1], pixels[i + 2]) - pixels[i];
        pixels[i + 3] *= 1 - ramp(blueness, [30, 70]);
      }
    }
    canvas.getContext("2d").putImageData(new ImageData(pixels, width, height), 0, 0);
  }

  // The toy at its size, by day and by night. round: its round end. fades: the sides that fade into
  // what is around it. clearWater: the side where its own water is cleared.
  function getPictures(
    image,
    {
      name,
      left,
      right,
      top,
      base,
      far,
      white,
      crop,
      flip,
      round,
      stretch,
      fades = {},
      clearWater: water,
    },
  ) {
    const [width, height] = [right - left, stretch?.painted ?? base - top];
    const [cropLeft, cropRight, cropTop, cropBottom] = crop;
    const source = new OffscreenCanvas(
      Math.round(image.width * (cropRight - cropLeft)),
      Math.round(image.height * (cropBottom - cropTop)),
    );
    const context = source.getContext("2d");
    if (flip) {
      context.translate(source.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(image, -cropLeft * image.width, -cropTop * image.height);
    const day = resize(source, width, height);
    const { data } = day.getContext("2d").getImageData(0, 0, width, height);
    const sheet = { canvas: day, pixels: data, width, height };
    if (/^(nature|shore)/.test(name)) repaint(sheet, landPaints);
    if (white) repaint(sheet, whitePaints);
    if (water) clearWater(sheet, water);
    const night = new OffscreenCanvas(width, height);
    turnLightOff({ canvas: night, pixels: data.slice(), width, height }, nightLand, [], getGlow);
    if (!/^(nature|shore)/.test(name)) repaint(sheet, windowPaints);
    for (const [canvas, color] of [
      [day, haze.day],
      [night, haze.night],
    ]) {
      const context = canvas.getContext("2d");
      context.globalCompositeOperation = "source-atop";
      context.globalAlpha = far;
      context.fillStyle = color;
      context.fillRect(0, 0, width, height);
      context.globalAlpha = 1;
      if (round) roundEnd(context, round, width, height);
      fadeSides(context, fades, width, height);
    }
    return { day, night };
  }

  // Draws a toy on the tile. The part of a stretched one below stretch.from reaches down to its base.
  function drawToy(context, picture, { left, top, base, stretch }) {
    if (!stretch) {
      context.drawImage(picture, left, top);
      return;
    }
    const { width, height } = picture;
    const { from } = stretch;
    if (from > 0) context.drawImage(picture, 0, 0, width, from, left, top, width, from);
    context.drawImage(
      ...[picture, 0, from, width, height - from],
      ...[left, top + from, width, base - top - from],
    );
  }

  // The land fades out at the horizon before the toys come. Only the water and what is on it reach
  // that low, and they stay whole down to the border: so the river shows whole, and where two tiles
  // overlap at a join, no water shows twice as thick.
  for (const canvas of [tile.day, tile.night]) {
    const context = canvas.getContext("2d");
    const fade = context.createLinearGradient(0, horizon[0], 0, horizon[1]);
    fade.addColorStop(0, "rgb(0 0 0 / 0)");
    fade.addColorStop(1, "rgb(0 0 0)");
    context.globalCompositeOperation = "destination-out";
    context.fillStyle = fade;
    context.fillRect(0, horizon[0], canvas.width, horizon[1] - horizon[0]);
    context.globalCompositeOperation = "source-over";
  }

  const images = {};
  for (const [name, url] of Object.entries(urls)) images[name] = await load(url);
  for (const toy of toys) {
    const pictures = getPictures(images[toy.name], toy);
    for (const mode of ["day", "night"]) {
      const context = tile[mode].getContext("2d");
      if (toy.kind === "land") {
        context.save();
        context.filter = `blur(${shadow.blur}px)`;
        context.fillStyle = shadow.color;
        context.fillRect(toy.left + 4, toy.base - 5, toy.right - toy.left - 8, 7);
        context.restore();
      }
      drawToy(context, pictures[mode], toy);
    }
  }
}

// Runs in the browser. The tiles were painted one by one, so where two meet, the grass can be a
// little lighter on one side. Near each seam, every row moves toward the colors both tiles have
// there, so the seam does not show. The last tile meets the first, so the track can loop. It runs on
// the land before the toys, so a toy at the edge keeps its colors.
function blendSeams(tiles) {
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

// Runs in the browser. Gives the grass of the land near the tracks the blades of the felt grass of the
// ground, so the grass looks the same all over and runs on into the ground without a change. Each grass
// pixel takes the light and dark of the felt at the same spot of the stage, by day and by night, and
// keeps its own color, which is the felt's already (GROUND_COLOR). The day picture says which pixels
// are grass: only its hues and its light, not water, stone or a tree in the shade. rows: from the first
// row on, fully from the second. feltUrls: the felt by day and by night. origin: the felt pixel at the
// tile's top left corner. Every tile gets the same, so the outer edges of all tiles still join.
async function feltGrass(tile, { feltUrls, rows, origin, grass, helpers }) {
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
    const feltImage = await load(feltUrls[mode]);
    const feltCanvas = new OffscreenCanvas(feltImage.width, feltImage.height);
    feltCanvas.getContext("2d").drawImage(feltImage, 0, 0);
    const felt = read(feltCanvas).data;
    const feltMean = [0, 1, 2].map(
      (channel) =>
        felt.reduce((sum, value, i) => (i % 4 === channel ? sum + value : sum), 0) /
        (feltImage.width * feltImage.height),
    );
    const data = read(tile[mode]);
    const pixels = data.data;
    shares.forEach((share, at) => {
      if (share === 0) return;
      const x = ((at % width) + origin.x) % feltImage.width;
      const y = (Math.floor(at / width) + origin.y) % feltImage.height;
      const feltAt = (y * feltImage.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const factor = felt[feltAt + channel] / feltMean[channel];
        pixels[at * 4 + channel] *= 1 + share * (factor - 1);
      }
    });
    tile[mode].getContext("2d").putImageData(data, 0, 0);
  }
}

// Runs in the browser. Shrinks each tile to PX_PER_UNIT, puts the air before it, and returns it as WebP, by day and by night.
async function saveTiles(tiles, { pxPerUnit, quality, air, helpers }) {
  const { drawInAir, resize, toWebp } = new Function(`return (${helpers})()`)();
  const results = [];
  for (const tile of tiles) {
    const modes = {};
    for (const mode of ["day", "night"]) {
      const { width, height } = tile[mode];
      const small = resize(
        tile[mode],
        Math.round(width * pxPerUnit),
        Math.round(height * pxPerUnit),
      );
      modes[mode] = await toWebp(drawInAir(small, air[mode]), quality);
    }
    results.push(modes);
  }
  return results;
}

const getUrls = (toys) =>
  Object.fromEntries(toys.map(({ name }) => [name, readSheet(`cities/${name}`)]));

// Lays out the tiles of every city (layOutCity). The water at the edges of the tiles must be the same in
// all cities, so after a derail a tile of one city joins a tile of another, and one quay end (makeJoinEnd)
// closes the water where only one of them has it.
function layOutCities() {
  const cities = Object.fromEntries(
    Object.entries(CITIES).map(([name, tiles]) => [
      name,
      layOutCity(tiles, {
        ground: CITY_GROUND,
        facts: TOY_FACTS,
        plants: CITY_PLANTS[name],
        trees: EDGE_TREES[name],
      }),
    ]),
  );
  const edges = Object.values(cities)
    .flat()
    .flatMap(({ water }) => [water.left, water.right])
    .filter((water) => water !== null);
  if (edges.some((water) => !isSameWater(water, edges[0]))) {
    throw new Error("The water at the edges of the tiles is not the same in every city.");
  }
  return { cities, edgeWater: edges[0] };
}

// Makes the quay end that closes the water at the join of two tiles after a derail (getJoinEnd), by day
// and by night, and gives it to saveImage. Its middle is the join. Returns its size in pixels.
async function makeJoinEnd(page, saveImage, edgeWater, feltUrls) {
  const end = getJoinEnd(edgeWater);
  const half = Math.max(-end.left, end.right);
  const toy = { ...end, left: end.left + half, right: end.right + half };
  const tiles = await page.evaluateHandle(
    ([width, height]) => [
      { day: new OffscreenCanvas(width, height), night: new OffscreenCanvas(width, height) },
    ],
    [2 * half, HORIZON[1]],
  );
  const tile = await tiles.evaluateHandle(([first]) => first);
  await tile.evaluate(placeToys, {
    toys: [toy],
    urls: getUrls([toy]),
    horizon: HORIZON,
    landPaints: LAND_PAINTS,
    whitePaints: WHITE_PAINTS,
    windowPaints: WINDOW_PAINTS,
    nightLand: NIGHT_LAND,
    haze: HAZE,
    shadow: TOY_SHADOW,
    helpers,
  });
  // Its middle is on the join of two tiles.
  await tile.evaluate(feltGrass, {
    feltUrls,
    rows: FELT_ROWS,
    origin: { x: GROUND.width - (half % GROUND.width), y: FELT_ORIGIN.y },
    grass: LAND_GRASS,
    helpers,
  });
  const [modes] = await tiles.evaluate(saveTiles, {
    pxPerUnit: PX_PER_UNIT,
    quality: CITY_QUALITY,
    air: FAR_AIR,
    helpers,
  });
  for (const [mode, base64] of Object.entries(modes)) saveImage(`water-end/${mode}`, base64);
  const toPixels = (units) => Math.round(units * PX_PER_UNIT);
  return { width: toPixels(2 * half), height: toPixels(HORIZON[1]) };
}

// Makes the tiles of each backdrop, and gives them to saveImage(name, base64). Returns where the clouds of
// each tile are, if it has water at its left and right edge, and the number of its border picture, for
// sizes.json. feltUrls: the felt grass
// of the ground by day and by night, for the grass of the land (feltGrass). names: which backdrops.
// With a city, it also makes the quay end for the joins of two cities (makeJoinEnd), and returns its
// size in pixels as joinEnd.
export async function cutBackdrops(
  page,
  saveImage,
  feltUrls,
  names = ["hills", ...Object.keys(CITIES)],
) {
  const { cities, edgeWater } = layOutCities();
  const boxes = {};
  let joinEnd = null;
  if (names.some((name) => name in CITIES)) {
    joinEnd = await makeJoinEnd(page, saveImage, edgeWater, feltUrls);
  }
  for (const name of names) {
    const city = CITIES[name];
    const places = city ? city.map(() => CITY_LAND) : HILLS;
    const tiles = await page.evaluateHandle(() => []);
    for (const [index, place] of places.entries()) {
      const tile = await page.evaluateHandle(cutFarTile, {
        ...place,
        url: readSheet(place.sheet),
        edgeUrl: city ? readSheet(HILLS[index].sheet) : null,
        edge: BACKDROP_EDGE,
        // The land of a city fades out later, under its toys (placeToys).
        horizon: city ? [HORIZON[1], HORIZON[1]] : HORIZON,
        landPaints: LAND_PAINTS,
        cloudPaints: CLOUD_PAINTS,
        windowPaints: WINDOW_PAINTS,
        nightLand: NIGHT_LAND,
        helpers,
      });
      await tiles.evaluate((list, tile) => list.push(tile), tile);
    }
    await tiles.evaluate(blendSeams);
    for (let index = 0; index < places.length; index++) {
      const tile = await tiles.evaluateHandle((list, place) => list[place], index);
      await tile.evaluate(feltGrass, {
        feltUrls,
        rows: FELT_ROWS,
        origin: FELT_ORIGIN,
        grass: LAND_GRASS,
        helpers,
      });
    }
    for (const [index, { toys }] of (cities[name] ?? []).entries()) {
      const tile = await tiles.evaluateHandle((list, place) => list[place], index);
      await tile.evaluate(placeToys, {
        toys,
        urls: getUrls(toys),
        horizon: HORIZON,
        landPaints: LAND_PAINTS,
        whitePaints: WHITE_PAINTS,
        windowPaints: WINDOW_PAINTS,
        nightLand: NIGHT_LAND,
        haze: HAZE,
        shadow: TOY_SHADOW,
        helpers,
      });
    }
    const results = await tiles.evaluate(saveTiles, {
      pxPerUnit: PX_PER_UNIT,
      quality: city ? CITY_QUALITY : BACKDROP_QUALITY,
      air: FAR_AIR,
      helpers,
    });
    results.forEach((modes, index) => {
      for (const [mode, base64] of Object.entries(modes)) {
        saveImage(`backdrops/${name}/${mode}-${index + 1}`, base64);
      }
    });
    const borders = await cutBorders(
      page,
      saveImage,
      name,
      places.map((place, index) => cities[name]?.[index].toys ?? []),
    );
    boxes[name] = places.map(({ clouds, hasClouds = true }, index) => {
      const water = cities[name]?.[index].water;
      return {
        clouds: clouds.map(({ left, right, bottom }) => ({
          left,
          width: right - left,
          height: hasClouds ? bottom : 0,
        })),
        water: { left: Boolean(water?.left), right: Boolean(water?.right) },
        border: borders[index],
      };
    });
  }
  return { boxes, joinEnd };
}
