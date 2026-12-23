// Finds what could not be real in a tile of a city: a house in the water or on the sky, a boat on land, water that
// ends in a straight cut, half a wave, a bridge that does not meet the land, a toy on the wrong ground or in the wrong climate, a
// mirrored clock, the same toy twice side by side, two toys in one spot, a near thing that hides what is behind
// it, a roof that reaches up to the sun, or a landmark behind the waiting tram. city-layout.js runs it.
import { readFileSync } from "node:fs";
import {
  FAR_LIFT,
  MAIN_Y,
  TILE_WIDTH,
  WAIT_X,
} from "../../../client/src/components/scene/geometry.js";
import { PX_PER_UNIT } from "../sheet-map/sizes.js";

// A toy stays this far inside its tile, so the next tile never cuts it. Only water that runs on into
// the next tile (through) goes up to the edges.
export const FREE_EDGE = 4;
// How many units of a toy a nearer one may cover at the bottom, when both are near.
const MAX_COVERED = 6;
// How far apart the end of a bridge and the land may be, and how much higher or lower, in scene units.
const JOIN = 4;
// The same toy may stand twice in a row only this far apart, or it looks copied.
const COPY_GAP = 40;
// The tram waits on the main track at the start of each dilemma: as wide as its picture (sizes.json, in
// pixels), and its roof is this many scene units above the rails. A landmark may show above its roof, but
// not more than this share of it may be behind the tram. The tile lies FAR_LIFT higher on the stage, so
// in the rows of the tile the roof is that much lower.
const TRAM_PICTURE = JSON.parse(readFileSync("client/src/assets/scene/sizes.json", "utf8")).sprites[
  "tram/oslo/view-0"
];
const TRAM_WIDTH = TRAM_PICTURE.width / PX_PER_UNIT;
const TRAM_ROOF = 150;
const WAITING_TRAM = {
  left: WAIT_X - TRAM_WIDTH / 2,
  right: WAIT_X + TRAM_WIDTH / 2,
  top: MAIN_Y - TRAM_ROOF + FAR_LIFT,
};
const MAX_LANDMARK_HIDDEN = 0.25;
// No roof reaches higher than this row, so the sun and the moon stand free over the city (styles/sky.css).
const SKY_ROW = 88;
// Ground that is not land or water: the kinds that only carry what stands on them.
const GROUND_KINDS = new Set(["water", "shore", "sand"]);

const isBeside = (a, b) => a.right <= b.left || b.right <= a.left;

// The land of a row, or its water without the shores at its ends, from its first toy to its last.
export function getSpan(row) {
  const toys = row.filter(({ kind }) => kind !== "shore");
  return { left: toys[0].left, right: toys.at(-1).right };
}

// rows: the placed toys, row by row, from far to near. facts, plants, land: see layOutTile in city-layout.js.
// Returns a text for each mistake, with the name and the place of the toy.
export function findMistakes(rows, { facts, plants, land }) {
  const mistakes = [];
  const say = (toy, text) => mistakes.push(`${toy.name} at ${toy.left}: ${text}`);
  const all = rows.flat();
  const waterRows = rows.filter(([toy]) => toy.kind === "water");
  const waters = waterRows.map((row) => ({
    ...getSpan(row),
    shore: row[0].shore,
    base: row[0].base,
  }));
  const nearLand = all.filter(({ kind, far }) => kind === "land" && far === 0);
  // A strip of sand is one beach, also where its pieces meet.
  const sands = rows
    .filter(([toy]) => toy.kind === "sand")
    .map((row) => ({ ...getSpan(row), top: row[0].top, base: row[0].base }));
  const isOnSand = (toy) =>
    sands.some(
      (sand) =>
        toy.left >= sand.left - JOIN &&
        toy.right <= sand.right + JOIN &&
        toy.base >= sand.top &&
        toy.base <= sand.base,
    );
  const isIn = (toy, water) => toy.left >= water.left && toy.right <= water.right;

  function checkGround(toy) {
    const water = waters.find((water) => !isBeside(toy, water));
    if (toy.kind === "land") {
      if ([toy.left, toy.right].some((x) => land.getSkyline(x) > toy.base)) {
        say(toy, "stands on the sky");
      }
      if (water && toy.base > water.shore && !isOnSand(toy)) say(toy, "stands in the water");
      return;
    }
    if (!water) {
      say(toy, `a ${toy.kind} without water`);
    } else if (toy.kind === "bridge") {
      const deckLine = toy.top + toy.deck * (toy.base - toy.top);
      const meetsLand = (edge, side) =>
        nearLand.some(
          (land) => Math.abs(land[side] - edge) <= JOIN && Math.abs(land.base - deckLine) <= JOIN,
        );
      if (!meetsLand(toy.left, "right")) say(toy, "the left end of the deck meets no land");
      if (!meetsLand(toy.right, "left")) say(toy, "the right end of the deck meets no land");
      if (toy.base > water.base || toy.base < water.shore)
        say(toy, "its feet are not in the water");
    } else if (!isIn(toy, water)) {
      say(toy, `a ${toy.kind} that is partly on land`);
    } else if (toy.kind === "boat" && toy.top < water.shore) {
      say(toy, "a boat in front of the houses");
    }
  }

  // Each strip of water ends in a shore on both sides, not in a straight cut. Water that runs on into the
  // next tile reaches both edges of its tile (layOutCity checks the next tile).
  for (const water of waterRows) {
    const { left, right } = getSpan(water);
    const ends = all.filter(({ kind }) => kind === "shore");
    const hasEnd = (edge) => ends.some((end) => end.left < edge && end.right > edge);
    const isOpen = water[0].through && left === 0 && right === TILE_WIDTH;
    if (!isOpen && (!hasEnd(left) || !hasEnd(right))) {
      say(water[0], "water that ends in a straight cut");
    }
  }
  // Where two pieces of painted water meet, or a tile ends, each piece is calm. A quay can stop in the middle of a
  // piece, and there the same water just runs on.
  for (const water of waterRows) {
    const isCalm = (toy, share) => facts[toy.name].calm.some(([a, b]) => share >= a && share <= b);
    water
      .filter(({ kind }) => kind === "water")
      .forEach((toy, index, pieces) => {
        const next = pieces[index + 1];
        if (next && Math.abs(next.crop[0] - toy.crop[1]) < 0.001) return;
        if (!isCalm(toy, toy.crop[1]) || (next && !isCalm(next, next.crop[0]))) {
          say(toy, "half a wave where it ends");
        }
      });
    if (!isCalm(water[0], water[0].crop[0])) say(water[0], "half a wave where it starts");
  }
  // A strip of sand keeps its whole picture at both ends, where its round ends are drawn, and lies
  // along its water: each end is on a shore end of that water.
  const shoreEnds = all.filter(({ kind }) => kind === "shore");
  const isOnShoreEnd = (edge) => shoreEnds.some((end) => end.left <= edge && end.right >= edge);
  for (const sand of rows.filter(([toy]) => toy.kind === "sand")) {
    if (sand[0].crop[0] > 0 || sand.at(-1).crop[1] < 1)
      say(sand[0], "sand that ends in a straight cut");
    const { left, right } = getSpan(sand);
    if (!isOnShoreEnd(left) || !isOnShoreEnd(right))
      say(sand[0], "sand that does not end at the shores of its water");
  }

  for (const toy of all) {
    const fact = facts[toy.name] ?? {};
    if (toy.top < SKY_ROW) say(toy, "reaches up to the sun");
    if (fact.ground === "sand" && !isOnSand(toy)) say(toy, "needs sand under it");
    if (fact.noFlip && toy.flip) say(toy, "mirrored, but it has letters, a clock or a known shape");
    if (fact.landmark && !isBeside(toy, WAITING_TRAM)) {
      const hiddenShare = (toy.base - WAITING_TRAM.top) / (toy.base - toy.top);
      if (hiddenShare > MAX_LANDMARK_HIDDEN) say(toy, "a landmark behind the waiting tram");
    }
    if (toy.name.startsWith("nature/") && !plants.includes(toy.name)) {
      say(toy, "a plant that does not grow in this city");
    }
  }

  rows.forEach((row, index) => {
    row.forEach((toy, place) => {
      const free = toy.through ? 0 : FREE_EDGE;
      if (toy.left < free || toy.right > TILE_WIDTH - free) say(toy, "over the edge");
      if (GROUND_KINDS.has(toy.kind)) return;
      checkGround(toy);
      const next = row[place + 1];
      if (next?.left < toy.right) say(toy, "overlaps its neighbor");
      if (next?.name === toy.name && next.left - toy.right < COPY_GAP) {
        say(next, "the same toy twice side by side");
      }
      for (const nearer of rows.slice(index + 1).flat()) {
        if (GROUND_KINDS.has(nearer.kind) || isBeside(toy, nearer)) continue;
        if (nearer.base < toy.base) say(nearer, `stands behind ${toy.name}, but is drawn over it`);
        if (toy.far === 0 && toy.base - nearer.top > MAX_COVERED) say(nearer, `hides ${toy.name}`);
      }
    });
  });
  return mistakes;
}
