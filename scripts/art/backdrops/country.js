// The countryside behind the dark blue tram: hills with farms, fields and animals. Each of the 3 tiles is a calm
// picture of its own, made of single painted toys (art-source/raw/country/) on an empty land. country-layout.js
// places them and refuses what could not be real (country-mistakes.js).
//
// x: from the left of the tile, row: from its top, both in scene units. A thing stands with the middle of its foot
// on that spot. Its size comes from the spot: the higher it lies on the hills, the further away it is. So a spot
// has no size of its own.

// The size of each toy at the front of the land, near the wall, in scene units: its height, and its width from the
// shape of its picture. A sheep reaches up to the handle of a door, and an oak is as high as a house with two floors.
// - kind: "house" (it needs a path to its door), "tree", "animal", "thing" or "water".
// - door: where its door is, as a share of its width. on: "field" when it must stand on one.
// - near: the toy that it belongs to, and how far away from it it may be, for its size.
// - ground: how much of its width stands on the ground, when it is not all of it.
// - isRepeated: it is a piece of a long row, so it may stand next to another one.
// - windowsFrom: its windows lie below this share of its height, when its roof has their color.
// - isWhite: its cream paint turns white. isPlant: it gets the greens of the land.
export const COUNTRY_TOYS = {
  farmhouse: { kind: "house", height: 77.52, width: 80.4, door: 0.5, isWhite: true },
  barn: { kind: "house", height: 75.24, width: 89.5, door: 0.5 },
  "yellow-cottage": { kind: "house", height: 59.28, width: 71.2, door: 0.3 },
  "stone-cottage": { kind: "house", height: 59.28, width: 74.9, door: 0.51, windowsFrom: 0.58 },
  "red-cabin": { kind: "house", height: 54.72, width: 70.6, door: 0.73 },
  church: { kind: "house", height: 91.2, width: 94.2, door: 0.5, isWhite: true },
  mill: { kind: "house", height: 84.36, width: 68.4, door: 0.505, hub: { x: 0.506, y: 0.226 } },
  oak: { kind: "tree", height: 79.8, width: 77.2, ground: 0.34, isPlant: true },
  "apple-tree": { kind: "tree", height: 47.88, width: 39.9, ground: 0.28, isPlant: true },
  birch: { kind: "tree", height: 68.4, width: 29.4, ground: 0.27, isPlant: true },
  poplars: { kind: "tree", height: 79.8, width: 65.3, ground: 0.76, isPlant: true },
  hedge: { kind: "tree", height: 14, width: 54.5, isPlant: true },
  hedgerow: { kind: "tree", height: 22, width: 58.3, isPlant: true },
  "sheep-grazing": { kind: "animal", height: 18, width: 25.1, isWhite: true },
  "sheep-looking": { kind: "animal", height: 20, width: 25.5, isWhite: true },
  "sheep-facing": { kind: "animal", height: 20, width: 23.8, isWhite: true },
  "sheep-lying": { kind: "animal", height: 17, width: 24.4, isWhite: true },
  lamb: { kind: "animal", height: 12.5, width: 13.4, isWhite: true },
  "cow-standing": { kind: "animal", height: 28, width: 34.2, isWhite: true },
  "cow-grazing": { kind: "animal", height: 23, width: 32.8, isWhite: true },
  "cow-lying": { kind: "animal", height: 21, width: 30.1, isWhite: true },
  sheepdog: { kind: "animal", height: 14, width: 14.7, isWhite: true },
  "hen-white": { kind: "animal", height: 8.5, width: 6.1, near: ["hen-house", 60], isWhite: true },
  "hen-brown": { kind: "animal", height: 8.5, width: 6.1, near: ["hen-house", 60] },
  rooster: { kind: "animal", height: 11, width: 9.8, near: ["hen-house", 60] },
  "hen-house": { kind: "thing", height: 26.4, width: 25 },
  tractor: { kind: "thing", height: 35.2, width: 41.9, on: "field" },
  scarecrow: { kind: "thing", height: 35.2, width: 31.2, ground: 0.13, on: "field" },
  "hay-bales": { kind: "thing", height: 26.4, width: 28.6, on: "field" },
  beehives: { kind: "thing", height: 17.6, width: 33.8 },
  "washing-line": { kind: "thing", height: 24.2, width: 40 },
  fence: { kind: "thing", height: 11, width: 41.6, isRepeated: true },
  gate: { kind: "thing", height: 14, width: 26.7 },
  pond: { kind: "water", height: 34, width: 130 },
};

// A path of trodden sand, this wide at the front of the land. It lies flat, so it looks flatter where it runs from
// side to side.
export const PATH_WIDTH = 12;
export const PATH_FLATNESS = 0.36;

// land: see shapeLand in country-land.js.
// fields: each lies on its hill like a cloth: crop (a picture field-<crop>), and its upper and its lower edge (far, near),
// each from one x to another, this many units under the line where the hill starts. isBehind: on the hills behind.
// water: [name, x, row]. paths: each from the door of a house, or from a spot, through its points. It ends at another
// path ("path"), or it goes over the top of a hill ("over").
// toys: [name, x, row, options]. isMirrored; count: how many pieces of a fence stand side by side; liftsHead: this
// sheep moves.
// prettier-ignore
export const COUNTRY = [
  // The sheep farm: the white house and the red barn, the flock on its meadow, and the church behind the hills.
  {
    land: { down: [[640, 14], [1000, 4], [1360, 28], [1700, 4]] },
    fields: [
      { crop: "wheat", far: [1520, 1600, 14], near: [1500, 1620, 52] },
      { crop: "ploughed", far: [1606, 1676, 14], near: [1630, 1736, 50] },
      { crop: "rapeseed", far: [1682, 1752, 14], near: [1746, 1850, 48] },
      { crop: "rapeseed", far: [520, 580, 8], near: [510, 584, 26], isBehind: true },
      { crop: "corn", far: [456, 514, 9], near: [436, 502, 28], isBehind: true },
    ],
    paths: [
      { from: "farmhouse", points: [[1232, 226], [1150, 231], [1040, 222], [960, 208], [900, 190], [850, 158]], ends: "over" },
      { from: "barn", points: [[1356, 226], [1300, 231], [1232, 226]], ends: "path" },
      { from: "church", points: [[1030, 146], [1052, 158], [1060, 168]], ends: "over" },
    ],
    toys: [
      ["church", 1020, 136],
      ["birch", 975, 142],
      ["oak", 1090, 128, { isMirrored: true }],
      ["poplars", 380, 160],
      ["oak", 1700, 150],
      ["birch", 1752, 146],
      ["farmhouse", 1236, 212],
      ["barn", 1356, 212],
      ["oak", 1154, 212],
      ["apple-tree", 1096, 206],
      ["poplars", 1446, 206],
      ["hedgerow", 1296, 206],
      ["fence", 574, 196, { count: 4 }],
      ["gate", 652, 196],
      ["fence", 730, 196, { count: 4 }],
      ["sheep-grazing", 604, 224, { liftsHead: true }],
      ["sheep-facing", 696, 214],
      ["sheep-lying", 740, 226],
      ["lamb", 654, 233],
      ["sheep-grazing", 836, 230, { isMirrored: true }],
      ["sheep-looking", 552, 212, { isMirrored: true }],
      ["sheepdog", 640, 206],
      ["birch", 240, 206],
      ["oak", 330, 214],
      ["hedgerow", 400, 220],
      ["birch", 1900, 196],
      ["poplars", 1960, 212],
    ],
  },
  // The mill on its hill, with a cottage, the harvest and a scarecrow over the cabbages.
  {
    land: { isMirrored: true, down: [[470, 6], [811, 38], [1050, 20], [1400, 6]] },
    fields: [
      { crop: "stubble", far: [1330, 1440, 16], near: [1290, 1450, 66] },
      { crop: "ploughed", far: [1448, 1550, 16], near: [1460, 1590, 62] },
      { crop: "wheat", far: [1558, 1640, 16], near: [1602, 1710, 56] },
      { crop: "cabbages", far: [480, 580, 10], near: [452, 590, 36] },
      { crop: "wheat", far: [1070, 1150, 26], near: [1080, 1176, 52], isBehind: true },
      { crop: "corn", far: [990, 1062, 26], near: [980, 1070, 52], isBehind: true },
    ],
    paths: [
      { from: "mill", points: [[840, 186], [900, 206], [980, 224], [1060, 229]], ends: "path" },
      { from: "stone-cottage", points: [[1124, 229], [1060, 229], [1000, 231], [900, 228], [800, 214], [736, 192], [706, 164]], ends: "over" },
    ],
    toys: [
      ["oak", 330, 122],
      ["birch", 376, 126],
      ["poplars", 1630, 126],
      ["mill", 811, 172],
      ["stone-cottage", 1124, 214],
      ["tractor", 1520, 198],
      ["hay-bales", 1352, 204],
      ["hay-bales", 1424, 188],
      ["scarecrow", 520, 214],
      ["poplars", 1044, 206],
      ["oak", 1224, 216],
      ["beehives", 960, 200],
      ["apple-tree", 890, 188],
      ["hedgerow", 1772, 220],
      ["birch", 1840, 214],
      ["oak", 1900, 212],
      ["birch", 290, 200],
      ["poplars", 214, 196],
      ["hedgerow", 392, 224],
      ["sheep-grazing", 660, 224],
      ["sheep-lying", 610, 230, { isMirrored: true }],
    ],
  },
  // The cows at the pond, the yellow cottage with its apple trees, and the red cabin with the hens.
  {
    land: { sideways: [[600, 160], [1200, 120], [1700, -60]], down: [[620, 10], [1240, 30]] },
    fields: [
      { crop: "rapeseed", far: [1560, 1640, 12], near: [1536, 1650, 52] },
      { crop: "corn", far: [1648, 1720, 12], near: [1662, 1764, 40] },
      { crop: "wheat", far: [900, 990, 30], near: [880, 990, 62], isBehind: true },
      { crop: "ploughed", far: [812, 890, 24], near: [790, 868, 52], isBehind: true },
    ],
    water: [["pond", 800, 230]],
    paths: [
      { from: "yellow-cottage", points: [[1082, 228], [1160, 232], [1260, 230]], ends: "path" },
      { from: "red-cabin", points: [[1334, 224], [1260, 230], [1214, 212], [1222, 176], [1200, 142]], ends: "over" },
    ],
    toys: [
      ["oak", 420, 132, { isMirrored: true }],
      ["birch", 1060, 128],
      ["oak", 1820, 136],
      ["poplars", 1880, 134],
      ["yellow-cottage", 1096, 214],
      ["red-cabin", 1322, 212],
      ["washing-line", 1156, 206],
      ["apple-tree", 1026, 210],
      ["apple-tree", 984, 222, { isMirrored: true }],
      ["apple-tree", 950, 204],
      ["cow-standing", 630, 214],
      ["cow-grazing", 548, 212],
      ["cow-lying", 692, 230],
      ["fence", 500, 186, { count: 4 }],
      ["hen-house", 1424, 218],
      ["hen-white", 1392, 228],
      ["hen-brown", 1412, 232],
      ["rooster", 1448, 230],
      ["oak", 1492, 208],
      ["birch", 260, 208],
      ["oak", 330, 216],
      ["hedgerow", 1830, 224],
      ["birch", 1930, 196],
    ],
  },
];
