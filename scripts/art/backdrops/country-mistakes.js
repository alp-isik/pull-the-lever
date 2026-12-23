// Finds what could not be real in a tile of the countryside: a house in the air or without a path to its door, a sheep
// in the wheat or in the pond, a tractor on the grass, a door behind a tree, two copies side by side, a path
// that ends in the grass, or a place with too much in it. country-layout.js runs it.
import { TILE_WIDTH } from "../../../client/src/components/scene/geometry.js";
import {
  getDistanceToPath,
  getDoor,
  getFieldLine,
  getLine,
  getSpotOnField,
  isInWater,
  isOnFront,
} from "./country-ground.js";
import { FREE_EDGE } from "./country-land.js";
import { PATH_FLATNESS, PATH_WIDTH } from "./country.js";

// The wall stands in front of the land from here on.
const LAST_ROW = 240;
// A thing stands this far under the line where its hill starts, at least.
const LEAST_GROUND = 2;
// The same toy may stand twice only this far apart, in its own widths, or it looks copied.
const COPY_WIDTHS = 2;
// How much of a thing a nearer one may hide. A tree may hide more of another tree.
const MOST_HIDDEN = 0.2;
const MOST_HIDDEN_TREE = 0.45;
// Two ends of a path meet when they are this close, and a path over a hill ends this close to its line.
const JOIN = 7;
// It stays a calm place.
const MOST_TOYS = 34;
// Nothing reaches higher than this row, so the sun and the moon stand free over the land (land/skySpots.js).
const SKY_ROW = 84;
// A phone shows only this part of a tile at the start of a round, and it needs a house there too.
const PHONE_VIEW = [440, 1400];

const getOverlap = (a, b) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.base, b.base) - Math.max(a.top, b.top));
const getArea = ({ left, right, top, base }) => (right - left) * (base - top);

// The spots where a toy touches the ground: its two sides and its middle.
function getFeet({ left, right, base, fact }) {
  const middle = (left + right) / 2;
  const half = ((right - left) / 2) * (fact.ground ?? 0.92);
  return [middle - half, middle, middle + half].map((x) => [x, base]);
}

// Spots along the whole way of a path, not only its points.
function getSpots({ points }) {
  return points.slice(1).flatMap(([x1, y1], index) => {
    const [x0, y0] = points[index];
    return Array.from({ length: 8 }, (_, step) => {
      const share = (step + 1) / 8;
      return [x0 + (x1 - x0) * share, y0 + (y1 - y0) * share];
    });
  });
}

// tile: from layOutCountryTile. Returns a text for each mistake, with the name and the place of the toy.
export function findCountryMistakes({ ground, fields, water, paths, toys }) {
  const mistakes = [];
  const say = (toy, text) => mistakes.push(`${toy.name} at ${toy.x}, ${toy.base}: ${text}`);
  const sayPath = (path, text) =>
    mistakes.push(`path from ${path.points[0].slice(0, 2).join(", ")}: ${text}`);
  const isOnPath = ([x, row], size, except = null) =>
    paths.some(
      (path) =>
        path.house !== except?.id &&
        getDistanceToPath(path, x, row, PATH_FLATNESS) < (PATH_WIDTH * size) / 2,
    );
  const isOnField = ([x, row]) =>
    fields.some(
      (field) =>
        getSpotOnField(ground, field, x, row) && isOnFront(ground, x, row) === field.isFront,
    );
  const isWet = ([x, row]) => water.some((pond) => isInWater(pond, x, row));

  for (const toy of [...toys, ...water]) {
    const feet = getFeet(toy);
    if (toy.left < FREE_EDGE || toy.right > TILE_WIDTH - FREE_EDGE) say(toy, "over the edge");
    if (toy.base > LAST_ROW) say(toy, "stands behind the wall");
    if (feet.some(([x, row]) => row < getLine(ground, x, toy.isFront) + LEAST_GROUND))
      say(toy, "floats");
    if (toy.top < SKY_ROW) say(toy, "reaches up to the sun");
  }

  for (const toy of toys) {
    const feet = getFeet(toy);
    if (feet.some(isWet)) say(toy, "stands in the water");
    if (feet.some((foot) => isOnPath(foot, toy.size, toy))) say(toy, "stands on a path");
    if (toy.fact.on === "field" && !feet.every(isOnField)) say(toy, "is not on a field");
    if (toy.fact.on !== "field" && feet.some(isOnField)) say(toy, "stands on a field");
    if (toy.fact.near) {
      const [name, most] = toy.fact.near;
      const isNear = toys.some(
        (other) =>
          other.name === name &&
          Math.hypot(other.x - toy.x, other.base - toy.base) < most * toy.size,
      );
      if (!isNear) say(toy, `is far from its ${name}`);
    }
    if (toy.kind === "house" && !paths.some((path) => path.house === toy.id)) {
      say(toy, "has no path to its door");
    }
  }

  toys.forEach((toy, index) => {
    for (const nearer of toys.slice(index + 1)) {
      const hidden = getOverlap(toy, nearer) / getArea(toy);
      const areTrees = toy.kind === "tree" && nearer.kind === "tree";
      if (hidden > (areTrees ? MOST_HIDDEN_TREE : MOST_HIDDEN)) say(nearer, `hides ${toy.name}`);
      if (toy.kind === "house") {
        const [doorX] = getDoor(toy);
        if (
          nearer.left < doorX + 5 * toy.size &&
          nearer.right > doorX - 5 * toy.size &&
          nearer.top < toy.base &&
          nearer.base > toy.base
        ) {
          say(nearer, `stands in front of the door of the ${toy.name}`);
        }
      }
      const isCopy = toy.name === nearer.name && toy.flip === nearer.flip;
      const width = Math.max(toy.right - toy.left, nearer.right - nearer.left);
      if (
        isCopy &&
        !toy.fact.isRepeated &&
        Math.hypot(toy.x - nearer.x, toy.base - nearer.base) < COPY_WIDTHS * width
      ) {
        say(nearer, "the same toy twice side by side");
      }
    }
  });

  for (const path of paths) {
    const [endX, endRow] = path.points.at(-1);
    if (path.ends === "over") {
      const lines = [ground.getRidge(endX), ground.getSkyline(endX)];
      if (!lines.some((line) => Math.abs(line - endRow) < JOIN))
        sayPath(path, "does not go over the hill");
    } else {
      const meets = paths.some(
        (other) => other !== path && getDistanceToPath(other, endX, endRow, PATH_FLATNESS) < JOIN,
      );
      if (!meets) sayPath(path, "ends in the grass");
    }
    const spots = getSpots(path);
    const spotOnField = spots.find(isOnField);
    if (spotOnField) mistakes.push(`path at ${spotOnField.map(Math.round)}: runs over a field`);
    const wetSpot = spots.find(isWet);
    if (wetSpot) mistakes.push(`path at ${wetSpot.map(Math.round)}: runs into the water`);
  }

  for (const field of fields) {
    const xs = [field.far[0], field.far[1], field.near[0], field.near[1]];
    if (Math.min(...xs) < FREE_EDGE || Math.max(...xs) > TILE_WIDTH - FREE_EDGE) {
      mistakes.push(`${field.crop}: over the edge`);
    }
    const places = [0, 0.5, 1].map((share) => ({
      top: field.far[0] + (field.far[1] - field.far[0]) * share,
      bottom: field.near[0] + (field.near[1] - field.near[0]) * share,
    }));
    for (const { top, bottom } of places) {
      if (getFieldLine(ground, field, top) + field.far[2] < getLine(ground, top, field.isFront)) {
        mistakes.push(`${field.crop} at ${Math.round(top)}: reaches over its hill`);
      }
      const lowest = getFieldLine(ground, field, bottom) + field.near[2];
      if (field.isFront ? lowest > LAST_ROW : lowest > getLine(ground, bottom, true)) {
        mistakes.push(
          `${field.crop} at ${Math.round(bottom)}: lies behind the ${field.isFront ? "wall" : "hill in front"}`,
        );
      }
    }
  }

  if (toys.length > MOST_TOYS) mistakes.push(`${toys.length} toys: this is a calm place`);
  const isOnPhone = ({ kind, left, right }) =>
    kind === "house" && left > PHONE_VIEW[0] && right < PHONE_VIEW[1];
  if (!toys.some(isOnPhone)) mistakes.push("no house where a phone looks");
  return mistakes;
}
