// Works out where everything of the countryside stands (country.js), and refuses a tile that could not be real
// (country-mistakes.js). It needs no picture, so the tests run it too (client/test/country.test.js).
import { getDoor, getLine, isOnFront } from "./country-ground.js";
import { shapeLand } from "./country-land.js";
import { findCountryMistakes } from "./country-mistakes.js";

// How big a thing is at a row of the front hills: its full size at the last of these rows, and smaller in a line up
// to the first one. The hills behind are far away, so everything there has one small size.
const DEPTH_ROWS = [116, 236];
const DEPTH_SIZES = [0.4, 1];
const BEHIND_SIZE = 0.42;
// How much the furthest things go into the haze (HAZE in palette.js).
const MOST_HAZE = 0.38;

export function getSizeAt(ground, x, row) {
  if (!isOnFront(ground, x, row)) return BEHIND_SIZE;
  const share = (row - DEPTH_ROWS[0]) / (DEPTH_ROWS[1] - DEPTH_ROWS[0]);
  const depth = Math.min(1, Math.max(0, share));
  return DEPTH_SIZES[0] + (DEPTH_SIZES[1] - DEPTH_SIZES[0]) * depth;
}

const getHaze = (size) => (MOST_HAZE * (1 - size)) / (1 - BEHIND_SIZE);

// A toy as a box, for drawing (place-toys.js) and for the check.
function placeToy(
  ground,
  facts,
  [name, x, row, { isMirrored = false, count = 1, liftsHead = false } = {}],
  index,
) {
  const fact = facts[name];
  if (!fact) throw new Error(`There is no toy "${name}" for the countryside.`);
  const size = getSizeAt(ground, x, row);
  const pieceWidth = Math.max(1, Math.round(fact.width * size));
  const left = Math.round(x - (pieceWidth * count) / 2);
  return {
    id: `${name}-${index}`,
    name,
    kind: fact.kind,
    fact,
    x,
    size,
    left,
    right: left + pieceWidth * count,
    top: Math.round(row - fact.height * size),
    base: Math.round(row),
    count,
    liftsHead,
    pieceWidth,
    far: getHaze(size),
    flip: isMirrored,
    white: Boolean(fact.isWhite),
    isFront: isOnFront(ground, x, row),
  };
}

// The points of a path as [x, row, size]. from: the name of a house, or a point.
function placePath(ground, toys, { from, points, ends }) {
  const house = toys.find(({ name }) => name === from);
  if (typeof from === "string" && !house)
    throw new Error(`A path from "${from}", which is not there.`);
  const start = house ? getDoor(house) : from;
  const all = [start, ...points];
  return {
    house: house?.id ?? null,
    ends,
    isFront: isOnFront(ground, ...start),
    points: all.map(([x, row]) => [x, row, getSizeAt(ground, x, row)]),
  };
}

// far, near: see COUNTRY. Its colors get only half of the haze, or a far field turns gray.
function placeField(ground, { crop, far, near, isBehind = false }) {
  const x = (near[0] + near[1]) / 2;
  const row = getLine(ground, x, !isBehind) + (far[2] + near[2]) / 2;
  const size = getSizeAt(ground, x, row);
  return { crop, far, near, isFront: !isBehind, size, haze: getHaze(size) / 2 };
}

// One tile of COUNTRY, ready to draw: { ground, fields, paths, water, toys }, the toys from far to near. facts:
// COUNTRY_TOYS. Throws with a list of what could not be real.
export function layOutCountryTile({ land, fields = [], water = [], paths = [], toys }, facts) {
  const ground = shapeLand(land);
  const placedToys = toys.map((toy, index) => placeToy(ground, facts, toy, index));
  const tile = {
    ground,
    fields: fields.map((field) => placeField(ground, field)),
    water: water.map((toy, index) => placeToy(ground, facts, toy, index)),
    paths: paths.map((path) => placePath(ground, placedToys, path)),
    toys: placedToys.toSorted((a, b) => a.isFront - b.isFront || a.base - b.base),
  };
  const mistakes = findCountryMistakes(tile);
  if (mistakes.length > 0) throw new Error(`Not a real countryside:\n${mistakes.join("\n")}`);
  return tile;
}

// All tiles, or an error with the mistakes of every one of them.
export function layOutCountry(tiles, facts) {
  const mistakes = [];
  const laidOut = tiles.map((tile, index) => {
    try {
      return layOutCountryTile(tile, facts);
    } catch (error) {
      mistakes.push(`Tile ${index + 1}. ${error.message}`);
      return null;
    }
  });
  if (mistakes.length > 0) throw new Error(mistakes.join("\n"));
  return laidOut;
}
