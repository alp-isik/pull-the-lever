// Builds a tile of the countryside on its empty land (country.js), and cuts what moves in it: the sails of the
// mill, and a sheep that lifts its head. cut-backdrops.js runs it. The pixel work runs in the browser.
import { HORIZON, TILE_WIDTH } from "../../../client/src/components/scene/geometry.js";
import { FAR_AIR, FIELD_LOOK, HAZE } from "../palette.js";
import { PX_PER_UNIT, SPRITE_QUALITY } from "../sheet-map/sizes.js";
import { helpers, readSheet } from "../tools/sheet-tools.js";
import { getFieldLine } from "./country-ground.js";
import { PATH_FLATNESS, PATH_WIDTH } from "./country.js";
import { paintFields } from "./paint-fields.js";
import { placeToys } from "./place-toys.js";

const readToy = (name) => readSheet(`country/${name}`);
const SAND = "cities/shore-ends/7";

// The sheep that lifts its head shows as two pictures of the same sheep.
const LOOKING = "sheep-looking";
// The grass around the moving sheep that is on its picture too, in scene units. The picture starts and ends on
// whole steps of this size, so its pixels are those of the tile.
const PATCH_ROOM = 6;
const PATCH_STEP = 10;

// How wide the sails of the mill are, for the height of the mill.
const SAILS_SIZE = 1.14;

// The boxes of a toy for placeToys: one for each piece of a fence, else one.
function getBoxes(toy, name = toy.name) {
  const { left, pieceWidth, count, top, base, far, white, flip, fact } = toy;
  return Array.from({ length: count }, (_, piece) => ({
    name,
    kind: "country",
    left: left + piece * pieceWidth,
    right: left + (piece + 1) * pieceWidth,
    top,
    base,
    far,
    white,
    flip,
    crop: [0, 1, 0, 1],
    isPlant: Boolean(fact.isPlant),
    windowsFrom: fact.kind === "house" ? (fact.windowsFrom ?? 0) : null,
    castsShadow: true,
  }));
}

// Everything on a tile in drawing order. looks: the moving sheep has its head up.
function getAllBoxes({ water, toys }, looks) {
  const flat = {
    name: "fields",
    kind: "country",
    ...{ left: 0, right: TILE_WIDTH, top: 0, base: HORIZON[1] },
    ...{ far: 0, crop: [0, 1, 0, 1], windowsFrom: null },
  };
  return [
    flat,
    ...water.flatMap((toy) => getBoxes(toy).map((box) => ({ ...box, castsShadow: false }))),
    ...toys.flatMap((toy) => (toy.liftsHead && looks ? getLookingBoxes(toy) : getBoxes(toy))),
  ];
}

// The same sheep with its head up: its legs and its back stay where they are.
function getLookingBoxes(toy) {
  const [box] = getBoxes(toy, LOOKING);
  const scale = (toy.right - toy.left) / SHEEP.grazing.width;
  const height = Math.round(SHEEP.looking.height * scale);
  const width = Math.round(SHEEP.looking.width * scale);
  const place = toy.flip
    ? { left: toy.left, right: toy.left + width }
    : { left: toy.right - width, right: toy.right };
  return [{ ...box, ...place, top: toy.base - height }];
}
// The sizes of the two pictures of it on the sheet, in pixels.
const SHEEP = { grazing: { width: 285, height: 204 }, looking: { width: 288, height: 226 } };

// Paints the fields and the paths of a tile, and returns the address of each picture that placeToys needs.
async function getUrls(page, { fields, paths, ground, water, toys }, index) {
  const crops = [...new Set(fields.map(({ crop }) => crop))];
  const columns = Array.from({ length: TILE_WIDTH }, (_, x) => x);
  const fieldsUrl = await page.evaluate(paintFields, {
    size: { width: TILE_WIDTH, height: HORIZON[1] },
    lines: { ridge: columns.map(ground.getRidge), skyline: columns.map(ground.getSkyline) },
    fields: fields.map((field) => ({
      ...field,
      line: columns.map((x) => getFieldLine(ground, field, x)),
    })),
    paths,
    samples: Object.fromEntries(crops.map((crop) => [crop, readToy(`field-${crop}`)])),
    sand: readSheet(SAND),
    look: FIELD_LOOK,
    haze: HAZE.day,
    pathWidth: PATH_WIDTH,
    flatness: PATH_FLATNESS,
    seed: index + 1,
    helpers,
  });
  const names = new Set([...water, ...toys].map(({ name }) => name));
  if (toys.some(({ liftsHead }) => liftsHead)) names.add(LOOKING);
  return {
    fields: fieldsUrl,
    ...Object.fromEntries([...names].map((name) => [name, readToy(name)])),
  };
}

// Runs in the browser. A copy of the empty land of a tile, by day and by night.
function copyTile(tile) {
  const copy = (canvas) => {
    const result = new OffscreenCanvas(canvas.width, canvas.height);
    result.getContext("2d").drawImage(canvas, 0, 0);
    return result;
  };
  return { day: copy(tile.day), night: copy(tile.night) };
}

// Runs in the browser. The part of a tile in box (scene units) as it looks in the picture of the tile, as WebP.
async function cutPatch(tile, { box, pxPerUnit, air, quality, helpers }) {
  const { drawInAir, resize, toWebp } = new Function(`return (${helpers})()`)();
  const pictures = {};
  for (const mode of ["day", "night"]) {
    const { width, height } = tile[mode];
    const small = resize(tile[mode], Math.round(width * pxPerUnit), Math.round(height * pxPerUnit));
    const patch = new OffscreenCanvas(box.width * pxPerUnit, box.height * pxPerUnit);
    patch
      .getContext("2d")
      .drawImage(drawInAir(small, air[mode]), -box.left * pxPerUnit, -box.top * pxPerUnit);
    pictures[mode] = await toWebp(patch, quality);
  }
  return pictures;
}

// Runs in the browser. The sails, by day and by night, in the haze and the air of their mill.
async function cutSails({ url, side, far, haze, air, nightLand, quality, helpers }) {
  const { load, resize, toWebp, turnLightOff, drawInAir } = new Function(`return (${helpers})()`)();
  const image = await load(url);
  const square = Math.max(image.width, image.height);
  const canvas = new OffscreenCanvas(square, square);
  canvas.getContext("2d").drawImage(image, (square - image.width) / 2, (square - image.height) / 2);
  const day = resize(canvas, side, side);
  const night = new OffscreenCanvas(side, side);
  const { data } = day.getContext("2d").getImageData(0, 0, side, side);
  turnLightOff({ canvas: night, pixels: data, width: side, height: side }, nightLand);
  const pictures = {};
  for (const [mode, picture] of Object.entries({ day, night })) {
    const context = picture.getContext("2d");
    context.globalCompositeOperation = "source-atop";
    context.globalAlpha = far;
    context.fillStyle = haze[mode];
    context.fillRect(0, 0, side, side);
    pictures[mode] = await toWebp(drawInAir(picture, air[mode]), quality);
  }
  return pictures;
}

// Builds the tile, and returns what moves in it, as { name, kind, left, top, width, height } in scene units.
// tile: the empty land in the browser. laidOut: the tile from layOutCountry. options: for placeToys.
export async function buildCountryTile(page, saveImage, tile, laidOut, index, options) {
  const urls = await getUrls(page, laidOut, index);
  const place = (target, looks) =>
    target.evaluate(placeToys, { ...options, toys: getAllBoxes(laidOut, looks), urls });
  const moving = [];
  const save = (name, kind, box, pictures) => {
    for (const [mode, base64] of Object.entries(pictures))
      saveImage(`moving/${name}/${mode}`, base64);
    moving.push({ name, kind, ...box });
  };

  const sheep = laidOut.toys.find(({ liftsHead }) => liftsHead);
  if (sheep) {
    const copy = await tile.evaluateHandle(copyTile);
    await place(copy, true);
    const all = [...getBoxes(sheep), ...getLookingBoxes(sheep)];
    const from = (value) => Math.floor((value - PATCH_ROOM) / PATCH_STEP) * PATCH_STEP;
    const to = (value) => Math.ceil((value + PATCH_ROOM) / PATCH_STEP) * PATCH_STEP;
    const left = from(Math.min(...all.map((box) => box.left)));
    const top = from(Math.min(...all.map((box) => box.top)));
    // Its shadow falls to the right.
    const right = to(Math.max(...all.map((box) => box.right)) + (sheep.base - sheep.top) / 2);
    const box = { left, top, width: right - left, height: to(sheep.base) - top };
    const pictures = await copy.evaluate(cutPatch, {
      box,
      pxPerUnit: PX_PER_UNIT,
      air: FAR_AIR,
      quality: SPRITE_QUALITY,
      helpers,
    });
    save(`sheep-${index + 1}`, "sheep", box, pictures);
  }

  const mill = laidOut.toys.find(({ fact }) => fact.hub);
  if (mill) {
    const side = Math.round((mill.base - mill.top) * SAILS_SIZE);
    const pictures = await page.evaluate(cutSails, {
      url: readToy("mill-sails"),
      side: Math.round(side * PX_PER_UNIT * 1.5),
      far: mill.far,
      haze: options.haze,
      air: FAR_AIR,
      nightLand: options.nightLand,
      quality: SPRITE_QUALITY,
      helpers,
    });
    const hubX = mill.left + (mill.right - mill.left) * mill.fact.hub.x;
    const hubY = mill.top + (mill.base - mill.top) * mill.fact.hub.y;
    const round = (value) => Math.round(value * 10) / 10;
    const box = {
      left: round(hubX - side / 2),
      top: round(hubY - side / 2),
      width: side,
      height: side,
    };
    save("mill-sails", "sails", box, pictures);
  }

  await place(tile, false);
  return moving;
}
