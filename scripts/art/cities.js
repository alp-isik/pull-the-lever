// The cities behind the tracks. Each city is 3 tiles, and a tile is rows of toys on an empty land, from far
// to near. A toy is a picture in art-source/raw/cities/, such as oslo-1/2.
// A row: { kind, left, base, gap, far, white, toys }, in scene units.
// - kind: "land" for what stands on the ground, "water", "sand", "bridge" or "boat". city-layout.js checks
//   with it that the city could be real.
// - left: where the first toy starts. base: the line on which the toys stand. gap: the room between them.
// - far: how much they go into the haze, from 0 to 1. A far row repeats its toys up to the edge.
// - white: their cream walls turn white.
// A toy: [name, height, options]. Options: before (extra room), white, flip, and crop (the part of the
// picture from one share of its width to another).
import { TILE_WIDTH } from "../../client/src/components/scene/geometry.js";
import { getBox } from "./sheet-map.js";

// WebP quality. A city has much more in it than the hills, so it is a little lower.
export const CITY_QUALITY = 0.62;

// The empty hills on which every city stands. Its clouds go (hasClouds): the roofs of a city reach up to
// them, and where the window hides the clouds (scene.css), it would cut the roofs too.
export const CITY_LAND = {
  sheet: "cities/land",
  clouds: [getBox(490, 0, 655, 97), getBox(1435, 0, 1610, 121)],
  windows: [],
  skyHoles: [],
  hasClouds: false,
};

// The line on which the near houses stand, and where the deck of a bridge lies.
export const CITY_GROUND = 232;

// The rows by how far away they are.
// fillEnds: the rows whose free ends get trees up to the edges of the tile, at this share of their size.
const getFarRow = (toys) => ({
  kind: "land",
  left: 44,
  base: 168,
  far: 0.42,
  gap: 2,
  fillEnds: 0.7,
  toys,
});
const getMiddleRow = (toys) => ({
  kind: "land",
  left: 40,
  base: 200,
  far: 0.2,
  fillEnds: 0.85,
  toys,
});
const getFrontRow = (left, toys) => ({
  kind: "land",
  left,
  base: CITY_GROUND,
  gap: 3,
  fillEnds: 1,
  toys,
});
// A row of near land that ends where a bridge starts.
const getLandBefore = (right, toys) => ({
  kind: "land",
  right,
  base: CITY_GROUND,
  gap: 3,
  fillEnds: 1,
  toys,
});
// A bridge over the water that starts at left. deck: see placeBridge in city-layout.js.
const getBridge = (left, name, deck) => ({ kind: "bridge", left, toys: [[name, 0, { deck }]] });
const getBoat = (left, name, height, options) => ({
  kind: "boat",
  left,
  base: 265,
  toys: [[name, height, options]],
});

// What some toys need. ground: what they must stand on. noFlip: a picture that may not be mirrored,
// because it has letters, a clock, or the known shape of a real building. landmark: never behind the
// waiting tram.
const LANDMARKS = ["oslo", "istanbul", "lisbon", "melbourne"].flatMap((city) =>
  [1, 2, 3, 4, 5, 6].map((number) => `${city}-1/${number}`),
);
export const TOY_FACTS = {
  ...Object.fromEntries(LANDMARKS.map((name) => [name, { noFlip: true, landmark: true }])),
  "melbourne-2/2": { ground: "sand" },
  "melbourne-2/3": { noFlip: true },
  // The towers of the city centre fill the far rows: not one landmark.
  "melbourne-1/6": { noFlip: true },
};

// The trees that grow in each city: round trees everywhere, spruces in Oslo, cypresses in Istanbul and
// Lisbon. Melbourne has its own gum trees (melbourne-2/6) too.
// The trees at the ends of the rows of each city, at their size in a near row, used in turn.
export const EDGE_TREES = {
  oslo: [
    ["nature/3", 50],
    ["nature/1", 44],
    ["nature/4", 48],
    ["nature/2", 42],
  ],
  istanbul: [
    ["nature/6", 52],
    ["nature/1", 44],
    ["nature/2", 42],
  ],
  lisbon: [
    ["nature/1", 44],
    ["nature/6", 52],
    ["nature/2", 42],
  ],
  melbourne: [
    ["melbourne-2/6", 50],
    ["nature/1", 44],
    ["nature/2", 42],
  ],
};

export const CITY_PLANTS = {
  oslo: ["nature/1", "nature/2", "nature/3", "nature/4"],
  istanbul: ["nature/1", "nature/2", "nature/6"],
  lisbon: ["nature/1", "nature/2", "nature/6"],
  melbourne: ["nature/1", "nature/2"],
};

// The border between each backdrop and the grass band (cut-borders.js): a quay along the water at the front
// of a tile, and a lower edge on land. The names are strips of BORDER_STRIPS in sheet-map.js.
// - hills: a dry stone wall.
// - oslo: a granite quay along the harbor, and a low granite kerb on land.
// - istanbul: a stone quay with an iron railing, as along the Bosphorus.
// - lisbon: a stone quay with the black and white wave of its pavements, and bollards.
// - melbourne: a bluestone wall with an iron railing, as along the Yarra.
export const BORDERS = {
  hills: { land: "dry-stone-wall" },
  oslo: { water: "oslo-quay", land: "oslo-kerb" },
  istanbul: { water: "istanbul-quay" },
  lisbon: { water: "lisbon-quay" },
  melbourne: { water: "melbourne-quay" },
};

// A strip of water: pieces of a painted strip, without its rounded ends. Each end is a shore (ends,
// city-layout.js), or the edge of the tile, where the water runs on into the next tile (through). parts:
// the parts of the strip that take turns.
const getWater = ({ name, height, count, parts, ...row }) => ({
  kind: "water",
  ...row,
  toys: Array.from({ length: count }, (_, index) => [name, height, { crop: parts[index % 2] }]),
});

// A tile with a river or a harbor lies this much higher: all its toys, also the water and its quay, so a
// wide river shows between the quay and the border. The land under the water fades out (HORIZON), but the
// water stays whole down behind the border, so there is no gap and no line at a join. The painted water is
// not as high as that, so it is stretched down, without its quay (deepenWater in city-layout.js).
export const RIVER_LIFT = 28;

// Water with a low quay, at the front of a city. lift: see RIVER_LIFT.
const QUAY_STRIP = {
  lift: RIVER_LIFT,
  base: 284,
  shore: CITY_GROUND,
  name: "shore/1",
  height: 60,
  parts: [
    [0.2, 0.475],
    [0.525, 0.8],
  ],
};

// The row where the painted water starts under its quay, before the lift: the quay is the top 42% of it.
const QUAY_SHARE = 0.42;
export const WATER_LINE = Math.round(
  QUAY_STRIP.base - QUAY_STRIP.height * (1 - QUAY_SHARE) - RIVER_LIFT,
);

// The river that runs through all 3 tiles of a city, from edge to edge, so the water never stops. It is the
// same in every city, so after a derail the tiles of two cities with water join too.
const RIVER = getWater({ ...QUAY_STRIP, left: 0, count: 13, through: true });
// Where the river starts at the top, with its quay: below this row the edges of a tile are its water.
export const RIVER_TOP = QUAY_STRIP.base - QUAY_STRIP.height - RIVER_LIFT;

// The end of the river just inside a tile whose neighbor has it, closed by a quay end on its land side. from,
// to: the part of the tile with the water. After the river of tile 1 it is longer, so its end is out of sight
// also when the camera has moved on after a vote.
const getRiverEnd = (from, to) => ({ ...RIVER, span: [from, to], ends: "quay" });

// The river where a bay or a beach opens into it, at mouth: where the bay or the sand starts. There the
// quay stops, or this much further in (mouthInset), so its ends lie over the round ends of the sand. wall:
// the share of the painted strip at its top that is the quay.
const getRiver = (mouth, mouthInset = 0) => ({ ...RIVER, mouth, mouthInset, wall: QUAY_SHARE });

// A bay that reaches back to the far houses and ends in a river at the front: from left, this many pieces
// of 98 wide.
const getBay = (left, count) =>
  getWater({
    left,
    base: 284,
    shore: 200,
    ends: "rocks",
    name: "shore/2",
    height: 88,
    count,
    parts: [
      [0.2, 0.3],
      [0.6, 0.7],
    ],
  });

// A beach where the river flows into the sea: a strip of sand on its water, between two ends of the quay.
const SAND = {
  kind: "sand",
  left: 380,
  base: 250,
  toys: [
    ["shore-ends/7", 21.5, { crop: [0, 0.98] }],
    ["shore-ends/7", 21.5, { crop: [0.02, 0.98], flip: true }],
    ["shore-ends/7", 21.5, { crop: [0.02, 1] }],
  ],
};

// prettier-ignore
export const CITIES = {
  oslo: [
    // The fjord, from edge to edge: the Opera House and the Munch museum on the quay, Barcode between them, and the forest above.
    [
      getFarRow([["nature/4", 42], ["oslo-2/2", 38], ["nature/4", 46], ["oslo-3/6", 36], ["nature/4", 48], ["nature/3", 44]]),
      getMiddleRow([["nature/4", 48], ["oslo-2/3", 66], ["oslo-3/1", 70], ["oslo-3/2", 66], ["oslo-2/3", 66], ["oslo-3/3", 60], ["oslo-3/1", 72], ["nature/2", 42], ["oslo-3/2", 68]]),
      RIVER,
      getFrontRow(44, [["nature/3", 56], ["nature/2", 44], ["oslo-3/2", 78], ["oslo-2/3", 78], ["oslo-3/4", 76], ["nature/1", 46], ["oslo-2/4", 70], ["oslo-3/2", 76], ["oslo-1/1", 88, { white: true, before: 4 }], ["nature/1", 44, { before: 4 }], ["oslo-2/1", 90], ["oslo-1/6", 88], ["nature/2", 44], ["oslo-2/4", 70], ["nature/4", 56], ["oslo-2/2", 64], ["nature/1", 46], ["oslo-3/2", 78], ["oslo-2/3", 78], ["nature/4", 58], ["oslo-3/6", 60], ["nature/1", 40]]),
      getBoat(1010, "oslo-2/7", 30),
      getBoat(1420, "oslo-2/6", 32),
      getBoat(1700, "oslo-2/6", 30, { flip: true }),
    ],
    // The centre: the cathedral, the City Hall, Akershus on its green and the palace in its park.
    [
      getFarRow([["nature/4", 44], ["oslo-2/3", 48], ["oslo-3/1", 50], ["nature/4", 46], ["oslo-3/2", 48], ["nature/4", 48], ["oslo-2/2", 40]]),
      getRiverEnd(0, 190),
      getMiddleRow([["nature/2", 42], ["oslo-3/1", 70], ["oslo-2/3", 68], ["oslo-3/2", 68], ["oslo-3/3", 62], ["oslo-3/1", 72], ["oslo-2/3", 70], ["nature/4", 54]]),
      getFrontRow(44, [["nature/2", 46], ["oslo-2/2", 66], ["nature/1", 46], ["oslo-3/5", 64], ["oslo-2/5", 104], ["oslo-2/3", 80], ["nature/1", 48], ["oslo-1/2", 100, { before: 14 }], ["nature/1", 48], ["oslo-3/1", 86], ["nature/2", 48], ["oslo-1/3", 90], ["nature/3", 58], ["nature/2", 48], ["oslo-1/5", 74], ["nature/2", 48], ["oslo-3/2", 80], ["oslo-2/3", 80], ["nature/1", 46], ["oslo-3/4", 76], ["nature/4", 56], ["oslo-3/6", 62], ["nature/2", 44], ["nature/1", 40]]),
    ],
    // The hills above the city: the ski jump of Holmenkollen in the forest, wooden houses and villas.
    [
      getFarRow([["nature/4", 42], ["nature/3", 50], ["nature/4", 46], ["nature/3", 52], ["nature/4", 44], ["nature/3", 48]]),
      getRiverEnd(TILE_WIDTH - 62, TILE_WIDTH),
      getMiddleRow([["nature/4", 48], ["oslo-2/2", 48], ["nature/4", 54], ["nature/3", 52], ["oslo-3/6", 48], ["nature/4", 58], ["nature/3", 60], ["nature/4", 56], ["oslo-2/2", 50], ["nature/3", 54]]),
      getFrontRow(44, [["nature/4", 56], ["oslo-2/2", 68], ["nature/3", 58], ["oslo-3/6", 66], ["nature/2", 46], ["oslo-3/6", 68, { flip: true }], ["nature/4", 60], ["oslo-1/4", 108, { before: 3 }], ["nature/4", 62], ["nature/3", 60], ["oslo-2/2", 70], ["nature/2", 48], ["oslo-3/6", 70], ["nature/4", 60], ["oslo-2/2", 68, { flip: true }], ["nature/2", 46], ["oslo-3/6", 66], ["nature/4", 58], ["oslo-2/2", 66], ["nature/3", 56], ["nature/2", 44], ["oslo-3/6", 66]]),
    ],
  ],
  istanbul: [
    // The old city at the Golden Horn: Hagia Sophia, the Blue Mosque and the Grand Bazaar.
    [
      getFarRow([["istanbul-3/6", 46], ["nature/6", 44], ["istanbul-3/3", 50], ["istanbul-3/6", 44], ["istanbul-2/2", 46], ["nature/6", 42], ["istanbul-3/2", 46]]),
      getMiddleRow([["nature/6", 48], ["istanbul-3/1", 66], ["istanbul-3/6", 62], ["istanbul-3/2", 68], ["nature/2", 42], ["istanbul-3/3", 66], ["istanbul-2/2", 60], ["istanbul-3/1", 68]]),
      RIVER,
      getFrontRow(44, [["nature/6", 52], ["istanbul-3/6", 70], ["nature/1", 44], ["istanbul-2/1", 66], ["istanbul-3/5", 60], ["nature/6", 54], ["istanbul-3/4", 70], ["istanbul-2/1", 68], ["istanbul-1/1", 98], ["nature/2", 46], ["istanbul-1/2", 96], ["nature/6", 54], ["nature/1", 46], ["istanbul-3/3", 78], ["istanbul-3/1", 78], ["nature/6", 52], ["istanbul-3/6", 72], ["istanbul-2/1", 66], ["nature/2", 46], ["istanbul-3/4", 68], ["istanbul-3/2", 78], ["nature/1", 46], ["istanbul-2/2", 68], ["nature/6", 52]]),
      getBoat(1010, "istanbul-2/6", 30),
      getBoat(1580, "istanbul-2/6", 30, { flip: true }),
    ],
    // The Bosphorus: the bridge, and the Ortakoy mosque at the water.
    [
      getFarRow([["nature/2", 42], ["istanbul-2/5", 58], ["nature/2", 38], ["istanbul-3/6", 44], ["nature/2", 44], ["istanbul-2/2", 44]]),
      getMiddleRow([["nature/2", 44], ["istanbul-3/2", 64], ["istanbul-2/2", 60], ["nature/2", 50], ["istanbul-3/6", 60], ["istanbul-3/1", 64]]),
      getBay(672, 4),
      getRiver(672),
      getLandBefore(672, [["nature/2", 54], ["istanbul-3/2", 78], ["nature/1", 46], ["istanbul-3/6", 72], ["istanbul-2/1", 68], ["nature/2", 46], ["istanbul-2/3", 66]]),
      getFrontRow(1064, [["istanbul-1/5", 92], ["nature/1", 44], ["istanbul-3/2", 76], ["nature/6", 52], ["istanbul-2/1", 66], ["nature/2", 46], ["istanbul-3/4", 70], ["nature/2", 54], ["istanbul-3/1", 74], ["nature/1", 44], ["istanbul-3/6", 70]]),
      getBoat(1180, "istanbul-2/6", 30),
      getBoat(1600, "istanbul-2/6", 30, { flip: true }),
      getBridge(672, "istanbul-1/6", 0.645),
    ],
    // Beyoglu: the Galata Tower over the quay of Karakoy, the old apartments, and the towers of Levent far away.
    [
      getFarRow([["istanbul-2/5", 62], ["istanbul-3/2", 48], ["nature/2", 38], ["istanbul-2/5", 60], ["istanbul-3/6", 44], ["nature/6", 42]]),
      getMiddleRow([["nature/6", 48], ["istanbul-3/1", 68], ["istanbul-2/2", 62], ["istanbul-3/2", 68], ["istanbul-3/6", 62], ["nature/2", 44], ["istanbul-3/1", 70]]),
      RIVER,
      getFrontRow(44, [["nature/2", 46], ["istanbul-3/1", 82], ["istanbul-3/4", 70], ["nature/6", 54], ["istanbul-3/2", 82], ["nature/1", 46], ["istanbul-2/2", 70], ["istanbul-3/6", 74], ["nature/6", 54], ["istanbul-1/3", 112], ["istanbul-3/1", 84], ["istanbul-2/2", 70], ["istanbul-3/1", 84], ["nature/1", 46], ["istanbul-2/1", 68], ["istanbul-3/3", 80], ["nature/2", 46], ["istanbul-3/2", 80], ["istanbul-3/6", 72], ["nature/6", 54], ["istanbul-2/1", 66], ["istanbul-3/4", 70], ["nature/1", 46]]),
      getBoat(1180, "istanbul-2/6", 30, { flip: true }),
      getBoat(1700, "istanbul-2/6", 30),
    ],
  ],
  lisbon: [
    // The Tejo: the Belem Tower and the old warehouses on the quay.
    [
      getFarRow([["lisbon-3/6", 46], ["nature/6", 42], ["lisbon-2/2", 50], ["lisbon-3/1", 44], ["nature/2", 38], ["lisbon-2/1", 46]]),
      getMiddleRow([["nature/6", 48], ["lisbon-2/1", 62], ["lisbon-3/1", 64], ["lisbon-3/6", 60], ["lisbon-3/2", 66], ["nature/2", 42], ["lisbon-2/2", 64]]),
      RIVER,
      getFrontRow(44, [["nature/6", 52], ["lisbon-3/3", 68], ["nature/1", 44], ["lisbon-2/4", 66], ["lisbon-3/6", 70], ["nature/2", 46], ["lisbon-2/1", 74], ["lisbon-3/4", 74], ["lisbon-1/1", 94, { before: 5 }], ["lisbon-2/5", 62], ["lisbon-3/5", 58], ["nature/1", 44], ["lisbon-3/5", 58], ["nature/6", 52], ["lisbon-3/3", 68], ["nature/2", 46], ["lisbon-3/2", 76], ["lisbon-2/4", 66], ["nature/6", 50], ["lisbon-3/6", 70], ["lisbon-2/1", 74], ["nature/1", 44], ["lisbon-3/3", 68], ["lisbon-2/4", 66], ["nature/2", 44]]),
      getBoat(1010, "lisbon-2/6", 32),
      getBoat(1400, "lisbon-2/6", 32, { flip: true }),
      getBoat(1740, "lisbon-2/6", 30),
    ],
    // Baixa on the Tejo: the arch of Rua Augusta on the square at the river, the lift of Santa Justa and the cathedral.
    [
      getFarRow([["lisbon-2/1", 48], ["lisbon-3/1", 46], ["lisbon-3/6", 46], ["nature/6", 42], ["lisbon-2/2", 52]]),
      getMiddleRow([["nature/2", 42], ["lisbon-3/1", 66], ["lisbon-2/1", 66], ["lisbon-3/2", 68], ["lisbon-3/6", 62], ["lisbon-3/1", 66], ["nature/6", 48]]),
      RIVER,
      getFrontRow(44, [["nature/2", 46], ["lisbon-2/1", 76], ["lisbon-3/2", 76], ["nature/1", 46], ["lisbon-3/3", 70], ["lisbon-2/4", 68], ["nature/6", 52], ["lisbon-3/1", 76], ["nature/1", 46], ["lisbon-1/6", 100], ["lisbon-1/4", 102], ["lisbon-2/1", 80], ["nature/2", 46], ["lisbon-1/5", 88], ["nature/6", 54], ["lisbon-3/2", 78], ["lisbon-2/4", 68], ["nature/1", 46], ["lisbon-3/1", 76], ["lisbon-3/6", 72], ["nature/2", 44], ["lisbon-2/1", 76], ["lisbon-3/2", 76], ["nature/6", 52], ["lisbon-3/3", 68]]),
      getBoat(1080, "lisbon-2/6", 30, { flip: true }),
      getBoat(1620, "lisbon-2/6", 32),
    ],
    // The red bridge over the river, and Alfama with its castle and the Pantheon.
    [
      getFarRow([["nature/6", 42], ["lisbon-3/6", 44], ["lisbon-2/2", 48], ["nature/2", 38], ["lisbon-2/1", 46]]),
      getMiddleRow([["nature/6", 48], ["lisbon-3/6", 60], ["lisbon-2/1", 62], ["lisbon-2/2", 66], ["nature/2", 42], ["lisbon-3/2", 64]]),
      getBay(672, 4),
      getRiver(672),
      getLandBefore(672, [["nature/6", 52], ["lisbon-3/6", 70], ["lisbon-3/2", 74], ["nature/2", 46], ["lisbon-3/5", 56], ["nature/6", 52], ["lisbon-3/3", 66]]),
      getFrontRow(1064, [["lisbon-2/2", 86], ["lisbon-1/3", 86], ["nature/6", 54], ["lisbon-2/3", 88], ["nature/1", 46], ["lisbon-3/4", 76], ["lisbon-2/1", 74], ["lisbon-3/6", 70], ["nature/2", 44], ["lisbon-3/2", 74], ["nature/6", 52], ["lisbon-3/3", 66]]),
      getBoat(1300, "lisbon-2/6", 30),
      getBoat(1760, "lisbon-2/6", 30, { flip: true }),
      getBridge(672, "lisbon-1/2", 0.69),
    ],
  ],
  melbourne: [
    // The Yarra: Flinders Street Station, the bridge over the river and the spire of the Arts Centre.
    [
      getFarRow([["melbourne-1/6", 68], ["nature/2", 38], ["melbourne-3/4", 54], ["melbourne-3/3", 54], ["melbourne-1/6", 66], ["nature/2", 36]]),
      getMiddleRow([["melbourne-2/6", 48], ["melbourne-3/3", 72], ["melbourne-2/4", 66], ["melbourne-3/4", 72], ["melbourne-1/6", 80], ["melbourne-2/4", 64], ["melbourne-3/2", 54]]),
      getBay(790, 3),
      getRiver(790),
      getLandBefore(790, [["melbourne-2/6", 52], ["melbourne-3/2", 62], ["melbourne-2/1", 62], ["melbourne-3/6", 66], ["melbourne-2/6", 50], ["melbourne-1/1", 92]]),
      getFrontRow(1084, [["melbourne-2/6", 52], ["melbourne-1/3", 102], ["melbourne-2/6", 50], ["melbourne-1/4", 66], ["melbourne-3/2", 62], ["melbourne-2/4", 74], ["melbourne-2/6", 52], ["melbourne-3/1", 72], ["melbourne-2/3", 78], ["melbourne-2/6", 50], ["melbourne-3/2", 62]]),
      getBoat(1400, "oslo-2/6", 30),
      getBridge(790, "melbourne-2/5", 0.57),
    ],
    // The centre along the Yarra: the Exhibition Building in its garden, the cathedral and the shops.
    [
      getFarRow([["melbourne-1/6", 70], ["melbourne-3/3", 56], ["melbourne-3/4", 56], ["melbourne-1/6", 66], ["nature/2", 38]]),
      getMiddleRow([["melbourne-2/6", 48], ["melbourne-2/4", 66], ["melbourne-3/3", 72], ["melbourne-1/6", 82], ["melbourne-3/4", 72], ["melbourne-2/4", 66]]),
      RIVER,
      getFrontRow(44, [["melbourne-2/6", 52], ["melbourne-2/1", 62], ["melbourne-3/1", 72], ["melbourne-2/6", 50], ["melbourne-3/2", 64], ["melbourne-2/6", 52], ["melbourne-3/2", 64], ["melbourne-2/4", 76], ["melbourne-1/2", 88], ["melbourne-2/6", 52], ["melbourne-1/5", 98], ["melbourne-2/6", 50], ["melbourne-2/3", 84], ["melbourne-3/3", 84], ["melbourne-2/6", 52], ["melbourne-2/1", 62], ["melbourne-3/6", 66], ["melbourne-2/6", 50], ["melbourne-3/2", 62], ["melbourne-3/1", 72], ["melbourne-2/4", 74], ["melbourne-2/6", 50]]),
      getBoat(1500, "oslo-2/6", 30),
    ],
    // The beach where the Yarra flows into the bay: the bathing boxes of Brighton, bungalows and terraces with the towers far away.
    [
      getFarRow([["nature/2", 38], ["melbourne-1/6", 64], ["nature/2", 40], ["melbourne-3/4", 48], ["melbourne-3/3", 48]]),
      getMiddleRow([["melbourne-2/6", 48], ["melbourne-2/1", 50], ["melbourne-3/5", 48], ["nature/2", 42], ["melbourne-3/2", 54], ["melbourne-3/1", 58]]),
      { kind: "land", left: 44, base: 224, far: 0.08, gap: 3, toys: [["melbourne-2/6", 52], ["melbourne-3/5", 54], ["nature/1", 44], ["melbourne-2/1", 60], ["melbourne-2/6", 50], ["melbourne-3/1", 70], ["nature/2", 44], ["melbourne-3/5", 54]] },
      SAND,
      getRiver(SAND.left, 12),
      { kind: "land", left: 460, base: 243, gap: 70, toys: [["melbourne-2/2", 40], ["melbourne-2/2", 40, { flip: true }], ["melbourne-2/2", 40], ["melbourne-2/2", 40, { flip: true }], ["melbourne-2/2", 40], ["melbourne-2/2", 40, { flip: true }], ["melbourne-2/2", 40], ["melbourne-2/2", 40, { flip: true }]] },
      { kind: "boat", left: 1010, base: 282, toys: [["oslo-2/6", 30]] },
      { kind: "boat", left: 1580, base: 282, toys: [["oslo-2/6", 28, { flip: true }]] },
    ],
  ],
};
