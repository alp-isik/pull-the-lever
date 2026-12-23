// Works out where each toy of a city stands (cities.js), and refuses a city that could not be real
// (city-mistakes.js), or whose water stops at the edge of a tile where the next tile has none.
import { readFileSync } from "node:fs";
import { HORIZON, TILE_WIDTH } from "../../../client/src/components/scene/geometry.js";
import { WATER_LINE } from "./cities.js";
import { findMistakes, FREE_EDGE, getSpan } from "./city-mistakes.js";

// The pieces that close a strip of water at its left and right end, by the kind of shore. land: where the
// land of the left piece ends, as a share of its width from its outer side; the right piece is its mirror.
// top: the share at its top that is left out, such as bushes that would stand in the grass of the city.
const SHORE_ENDS = {
  rocks: { names: ["shore-ends/1", "shore-ends/2"], land: 0.67, top: 0.2 },
  quay: { names: ["shore-ends/5", "shore-ends/6"], land: 0.76, top: 0 },
};
// A shore end shows its land and this share more, so the edge of the picture cuts no rock or step.
const END_WATER = 0.08;
// The grass at the outer side and at the top of a shore end fades into the land over these shares of the
// picture, so it shows no edge of its own.
const END_GRASS_FADES = { outer: 0.12, top: 0.3 };
// How much of a shore end lies over its water, as a share of the part that shows.
const END_OVER_WATER = 0.45;
// The round end of the quay in the painted strip of a river, as a share of its width.
const QUAY_END = 0.03;

// The size of a PNG file stands at fixed places in its first bytes.
function readPngSize(name) {
  const bytes = readFileSync(`art-source/raw/cities/${name}.png`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

// A toy as a box in scene units. crop: the part of the picture, as shares [left, right, top, bottom].
function getBox(name, kind, { left, base, height, far = 0, white = false, crop, flip = false }) {
  const [cropLeft, cropRight, cropTop, cropBottom] = [...(crop ?? [0, 1]), 0, 1].slice(0, 4);
  const size = readPngSize(name);
  const fullHeight = height / (cropBottom - cropTop);
  const width = Math.round((size.width * fullHeight * (cropRight - cropLeft)) / size.height);
  return {
    name,
    kind,
    left,
    right: left + width,
    top: base - height,
    base,
    far,
    white,
    crop: [cropLeft, cropRight, cropTop, cropBottom],
    flip,
  };
}

function moveToy(toy, left) {
  return { ...toy, left, right: left + (toy.right - toy.left) };
}

// The toys of a row. A row with right instead of left ends there. A far row starts again with its first toy
// until it is full.
function placeRow({ kind, left, right: end, base, gap = 0, far = 0, white = false, toys }) {
  const boxes = [];
  let x = left ?? 0;
  for (let index = 0; far > 0 || index < toys.length; index++) {
    const [name, height, { before = 0, ...options } = {}] = toys[index % toys.length];
    x += before;
    const box = getBox(name, kind, { white, ...options, left: x, base, height, far });
    if (far > 0 && box.right > TILE_WIDTH - FREE_EDGE) break;
    boxes.push(box);
    x = box.right + gap;
  }
  if (end === undefined) return boxes;
  const shift = end - boxes.at(-1).right;
  return boxes.map((box) => moveToy(box, box.left + shift));
}

// The rocks or the quay that close a strip of water at both ends. Each end is as high as the water, and
// lies partly over it. There its own painted water is cleared (clearWater), so the strip's water shows
// with no seam: the strip starts lower, below a bank. fades: how far its grass fades into the land at its
// top and outer side, as a share of the toy.
function placeShoreEnds(water, { ends, base }) {
  const { names, land, top } = SHORE_ENDS[ends];
  const height = water[0].base - water[0].top;
  // The share of the picture that shows, from its outer side.
  const shown = land + END_WATER;
  const outerFade = END_GRASS_FADES.outer / shown;

  const leftCrop = [0, shown, top, 1];
  const leftEnd = getBox(names[0], "shore", { left: 0, base, height, crop: leftCrop });
  const leftBesideWater = Math.round(leftEnd.right * (1 - END_OVER_WATER));

  const rightCrop = [1 - shown, 1, top, 1];
  const rightEnd = getBox(names[1], "shore", { left: 0, base, height, crop: rightCrop });
  const rightOverWater = Math.round(rightEnd.right * END_OVER_WATER);

  return [
    {
      ...moveToy(leftEnd, water[0].left - leftBesideWater),
      fades: { top: END_GRASS_FADES.top, left: outerFade },
      clearWater: { side: "right", share: END_OVER_WATER },
    },
    {
      ...moveToy(rightEnd, water.at(-1).right - rightOverWater),
      fades: { top: END_GRASS_FADES.top, right: outerFade },
      clearWater: { side: "left", share: END_OVER_WATER },
    },
  ];
}

// A strip of sand gets round ends, as a beach does.
function roundSandEnds(sand) {
  return sand.map((toy, index) => {
    if (index === 0) return { ...toy, round: "left" };
    if (index === sand.length - 1) return { ...toy, round: "right" };
    return toy;
  });
}

// The part of a toy from one x to another, in scene units, with the matching part of its picture.
function cutToy(toy, from, to) {
  if (from === toy.left && to === toy.right) return toy;
  const [cropLeft, cropRight, cropTop, cropBottom] = toy.crop;
  const share = (x) =>
    cropLeft + ((cropRight - cropLeft) * (x - toy.left)) / (toy.right - toy.left);
  return { ...toy, left: from, right: to, crop: [share(from), share(to), cropTop, cropBottom] };
}

// Only the water of a piece of a river strip, without the quay at its top.
function getWaterOnly(toy, wall) {
  const [cropLeft, cropRight, cropTop, cropBottom] = toy.crop;
  const top = toy.top + (toy.base - toy.top) * ((wall - cropTop) / (cropBottom - cropTop));
  return { ...toy, top, crop: [cropLeft, cropRight, wall, cropBottom] };
}

// The parts of a row between two places, in scene units. Only a toy that crosses one of them is cut.
function cutRow(toys, from, to) {
  return toys
    .filter((toy) => toy.right > from && toy.left < to)
    .map((toy) => cutToy(toy, Math.max(toy.left, from), Math.min(toy.right, to)));
}

// Where a bay or a beach meets a river (mouth: the span of the bay or the sand), the quay of the river
// stops: there only its water is drawn. The quay ends round, with the round ends of the painted strip.
// wall: the share of the strip at its top that is the quay.
function openMouth(river, mouth, wall) {
  const piece = river[0];
  const stripWidth = (piece.right - piece.left) / (piece.crop[1] - piece.crop[0]);
  const endWidth = Math.round(stripWidth * QUAY_END);
  // The round ends lie outside the mouth, with only water under them.
  const from = mouth.left - endWidth;
  const to = mouth.right + endWidth;

  const quay = { ...piece, kind: "shore", base: piece.top + (piece.base - piece.top) * wall };
  const leftQuayEnd = { ...quay, left: from, right: mouth.left, crop: [1 - QUAY_END, 1, 0, wall] };
  const rightQuayEnd = { ...quay, left: mouth.right, right: to, crop: [0, QUAY_END, 0, wall] };

  return [
    ...cutRow(river, piece.left, from),
    ...cutRow(river, from, to).map((toy) => getWaterOnly(toy, wall)),
    ...cutRow(river, to, river.at(-1).right),
    leftQuayEnd,
    rightQuayEnd,
  ];
}

// A bridge spans its water from shore to shore, and its deck lies on the ground line of the land at both
// ends. deck: where the top of the road is at its ends, as a share of its height from the top.
function placeBridge({ toys: [[name, , { deck }]] }, water, ground) {
  const size = readPngSize(name);
  const width = water.right - water.left;
  const height = Math.round((size.height * width) / size.width);
  const base = Math.round(ground + (1 - deck) * height);
  return {
    ...getBox(name, "bridge", { left: water.left, base, height }),
    right: water.right,
    deck,
  };
}

// Trees fill the free ends of the rows that ask for it (fillEnds), up to the edges of the tile, so no
// tile ends in empty grass. The rows on one line count as one: a gap between them is water or a bridge.
// trees: [name, height] of the city, used in turn. The rows get their trees in place.
function fillEnds(placed, rows, trees) {
  const lines = Map.groupBy(
    rows.flatMap((row, index) => (row.fillEnds ? [{ row, toys: placed[index] }] : [])),
    ({ row }) => row.base,
  );
  for (const [base, line] of lines) {
    const { row } = line[0];
    const getTree = (count, side) => {
      const [name, height] = trees[count % trees.length];
      const box = getBox(name, "land", {
        left: 0,
        base,
        height: height * row.fillEnds,
        far: row.far,
      });
      return { ...box, flip: (count + side) % 2 === 1 };
    };
    const first = line.reduce((a, b) => (b.toys[0].left < a.toys[0].left ? b : a)).toys;
    const last = line.reduce((a, b) => (b.toys.at(-1).right > a.toys.at(-1).right ? b : a)).toys;
    const gap = row.gap ?? 0;
    // The next tree in turn that fits in room and is not the toy next to it, or it looks copied.
    // null when none fits.
    const getFittingTree = (count, side, room, neighbor) => {
      for (let step = 0; step < trees.length; step++) {
        const tree = getTree(count + step, side);
        if (tree.name !== neighbor.name && tree.right - tree.left <= room) return tree;
      }
      return null;
    };
    for (let count = 0; ; count++) {
      const right = first[0].left - gap;
      const tree = getFittingTree(count, 0, right - FREE_EDGE, first[0]);
      if (tree === null) break;
      first.unshift({ ...tree, left: right - (tree.right - tree.left), right });
    }
    for (let count = 0; ; count++) {
      const left = last.at(-1).right + gap;
      const tree = getFittingTree(count, 1, TILE_WIDTH - FREE_EDGE - left, last.at(-1));
      if (tree === null) break;
      last.push({ ...tree, left, right: left + (tree.right - tree.left) });
    }
  }
}

// The span of the placed strip of one of these kinds that starts at left.
function getSpanAt(placed, left, kinds) {
  return getSpan(placed.find(([toy]) => kinds.includes(toy?.kind) && toy.left === left));
}

// The toys of a tile in drawing order. ground: the line on which the near houses stand, where the deck of a
// bridge lies. facts: what each toy needs (its ground, if it may be mirrored, if it is a landmark). plants:
// the nature toys that grow in this city. trees: the trees at the free ends of its rows. land: the far land behind
// it (fillValleys).
function layOutTile(rows, { ground, facts, plants, trees, land }) {
  const placed = rows.map((row) => {
    if (row.kind === "bridge") return [];
    const toys = placeRow(row).map((toy) => ({ ...toy, shore: row.shore, through: row.through }));
    // Water that runs on into the next tile: the edge of the tile cuts its last piece.
    return row.through ? cutRow(toys, 0, TILE_WIDTH) : toys;
  });
  rows.forEach((row, index) => {
    if (row.ends) {
      placed[index] = [...placed[index], ...placeShoreEnds(placed[index], row)];
    }
    if (row.mouth !== undefined) {
      const { left, right } = getSpanAt(placed, row.mouth, ["water", "sand"]);
      const inset = row.mouthInset ?? 0;
      const mouth = { left: left + inset, right: right - inset };
      placed[index] = openMouth(placed[index], mouth, row.wall);
    }
    if (row.kind === "sand") placed[index] = roundSandEnds(placed[index]);
    if (row.kind === "bridge") {
      placed[index] = [placeBridge(row, getSpanAt(placed, row.left, ["water"]), ground)];
    }
  });
  fillEnds(placed, rows, trees);
  const lift = Math.max(0, ...rows.map((row) => row.lift ?? 0));
  const lifted = placed.map((row) => row.map((toy) => deepenWater(liftToy(toy, lift))));
  const mistakes = findMistakes(lifted, { facts, plants, land });
  if (mistakes.length > 0) throw new Error(`Not a real city:\n${mistakes.join("\n")}`);
  return lifted.flat();
}

// A toy this many units higher, with the shore line of its water.
function liftToy(toy, lift) {
  const shore = toy.shore === undefined ? {} : { shore: toy.shore - lift };
  return { ...toy, top: toy.top - lift, base: toy.base - lift, ...shore };
}

// Water, or a shore at its end, that reaches down behind the border (HORIZON). Only its part below
// WATER_LINE is stretched, so the quay keeps its height. stretch: that line and the painted height, in rows
// from the top of the toy.
function deepenWater(toy) {
  if ((toy.kind !== "water" && toy.kind !== "shore") || toy.base <= WATER_LINE) return toy;
  const stretch = { from: Math.max(0, WATER_LINE - toy.top), painted: toy.base - toy.top };
  return { ...toy, base: HORIZON[1], stretch };
}

// The piece of water at one edge of a tile (x 0 or TILE_WIDTH), or null where the tile has land there.
function getEdgeWater(toys, edge) {
  const isAtEdge = (toy) => (edge === 0 ? toy.left === 0 : toy.right === TILE_WIDTH);
  return toys.find((toy) => toy.kind === "water" && isAtEdge(toy)) ?? null;
}

// True when two pieces of water at the edges of two tiles join: the same painted strip at the same
// height, both with their quay or both without. Two pieces of land join too (null).
export function isSameWater(a, b) {
  if (a === null || b === null) return a === b;
  const getLook = (toy) => [toy.name, toy.top, toy.base, toy.crop[2], toy.crop[3]].join();
  return getLook(a) === getLook(b);
}

// The tiles of a city, each laid out with layOutTile, as { toys, water }. water: the piece of water at its
// left and right edge, or null. The last tile joins the first, so where the water runs on over an
// edge, the next tile must go on with the same water, and where one has land there, so must the other.
export function layOutCity(tiles, options) {
  const laidOut = tiles.map((rows) => {
    const toys = layOutTile(rows, options);
    return { toys, water: { left: getEdgeWater(toys, 0), right: getEdgeWater(toys, TILE_WIDTH) } };
  });
  const mistakes = laidOut.flatMap(({ water }, index) => {
    const next = (index + 1) % laidOut.length;
    if (isSameWater(water.right, laidOut[next].water.left)) return [];
    return [`tile ${index + 1} does not join tile ${next + 1}: the water stops at the edge`];
  });
  if (mistakes.length > 0) throw new Error(`Not a real city:\n${mistakes.join("\n")}`);
  return laidOut;
}

// After a derail, a tile of the old city can meet one of a city that has land where the old one has
// water. This quay end then closes that water at the join (x 0). water: the piece at the right edge of
// the old tile. The water on its left is cleared, so the water of the old tile shows.
export function getJoinEnd(water) {
  const width = water.right - water.left;
  const base = water.top + water.stretch.painted;
  const [, end] = placeShoreEnds([{ ...water, left: -width, right: 0, base }], {
    ends: "quay",
    base,
  });
  return deepenWater(end);
}
