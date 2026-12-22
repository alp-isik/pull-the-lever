// Makes the backdrops of the scene, 3 tiles each: cuts the far land off the painted hills, and builds each
// city out of single painted toys on an empty land (cities.js). Also the quay end that closes the water
// where a tile of a city with water meets one without, after a derail, and the border between each
// backdrop and the grass band (cut-borders.js). cut-sprites.js runs it.
// The pixel work runs in the browser.
import { HORIZON, TILE_WIDTH } from "../../../client/src/components/scene/geometry.js";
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
} from "../palette.js";
import { BACKDROP_EDGE, HILLS } from "../sheet-map/backdrops.js";
import { BACKDROP_QUALITY, PX_PER_UNIT } from "../sheet-map/sizes.js";
import { helpers, readSheet } from "../tools/sheet-tools.js";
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
import { cutBorder } from "./cut-borders.js";
import { blendSeams, cutFarTile, growGrass } from "./far-land.js";
import { placeToys } from "./place-toys.js";

// The rows where the grass of the land gets the grass of the ground (growGrass): in front of the trees of the
// hills, which are part of their painting. A city's land gets it before its toys stand on it.
const GRASS_ROWS = [150, 235];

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
async function makeJoinEnd(page, saveImage, edgeWater, grassUrls) {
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
  await tile.evaluate(growGrass, {
    grassUrls,
    rows: GRASS_ROWS,
    left: TILE_WIDTH - half,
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
// each tile are, and if it has water at its left and right edge, for sizes.json. grassUrls: the
// grass far away by day and by night, for the grass of the land (growGrass). names: which backdrops.
// With a city, it also makes the quay end for the joins of two cities (makeJoinEnd), and returns its
// size in pixels as joinEnd.
export async function cutBackdrops(
  page,
  saveImage,
  grassUrls,
  names = ["hills", ...Object.keys(CITIES)],
) {
  const { cities, edgeWater } = layOutCities();
  const boxes = {};
  let joinEnd = null;
  if (names.some((name) => name in CITIES)) {
    joinEnd = await makeJoinEnd(page, saveImage, edgeWater, grassUrls);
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
      await tile.evaluate(growGrass, {
        grassUrls,
        rows: GRASS_ROWS,
        left: 0,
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
    await cutBorder(page, saveImage, name);
    boxes[name] = places.map(({ clouds, hasClouds = true }, index) => {
      const water = cities[name]?.[index].water;
      return {
        clouds: clouds.map(({ left, right, bottom }) => ({
          left,
          width: right - left,
          height: hasClouds ? bottom : 0,
        })),
        water: { left: Boolean(water?.left), right: Boolean(water?.right) },
      };
    });
  }
  return { boxes, joinEnd };
}
