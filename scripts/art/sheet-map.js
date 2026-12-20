// What lies where on the painted sheets, and how big and sharp each picture gets: the data that
// cut-sprites.js works with. From top to bottom: the sizes and the qualities, the sheets with one cut
// layout (the jobs), the dolls, the panorama tiles, the ground and the tracks.
import {
  BRANCH_POINTS,
  getTrackY,
  STEP,
  SWING_FRAMES,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "../../client/src/components/scene/geometry.js";
import { CAR_PAINTS, MONEY_PAINTS, SKIN_PAINTS, TRAM_PAINTS } from "./palette.js";

// Image pixels per scene unit. A scene unit is one pixel of a painted panorama tile (2172 x 724).
// The scene on a laptop shows up to about 0.45 CSS px per unit, so 0.9 is 2x for sharp screens.
export const PX_PER_UNIT = 0.9;

export const BACKDROP_QUALITY = 0.78;
export const SPRITE_QUALITY = 0.85;
// For the dolls and the player: a question loads up to 10 dolls with 4 pictures each. This looks the
// same as SPRITE_QUALITY, also on a phone screen at 3x density, and is almost a quarter smaller.
export const DOLL_QUALITY = 0.65;

// The edge of a sprite is its outline on one side: one x for each band of this many rows. With the
// edges, the drive finds when the tram touches a doll or a thing (tram-pose.js).
export const EDGE_BAND = 2;

// The lever of the player on its sheets (repaintLever in paint-tools.js).
const PLAYER_LEVER_SIZE = {
  armWidth: 27,
  hub: 15,
  frame: { left: -92, right: 145, top: -88, bottom: 32 },
};

// Each job: sheets that share one cut layout (the same sprites in the same places), the sprite
// names in reading order (row by row, left to right) for each sheet (null: not used), and how many
// scene units one sheet pixel is.
// alignBase: the sprites share one box, lined up on their bases, so they can swap in place.
// despillAll: the sprite has no real green, so take green out of every pixel, not only the edges.
// lampBox: a box in sprite pixels that the 2 sprites swap, before both are mirrored.
// margin: how many sheet pixels a sprite gets around its paint, when it is not 6.
// paints: the paints of palette.js that the sheet gets.
// levers: where each lever is on the sheet, and leverSize: how big it is (repaintLever in
// paint-tools.js).
// quality: the WebP quality, when it is not SPRITE_QUALITY.
// middles: for the things that the tram hits, the sheet x of the middle of each thing (null: the
// middle of its box), so a whole thing and its wreck line up although loose parts lie next to it.
// The sprite then gets a middleX, and the edge of its left side (EDGE_BAND).
// edgeSide: the side whose edge each sprite gets, such as the front of the tram.

// The views of the tram. On the tracks it is clearly higher than a doll next to it.
const TRAM_VIEWS_JOB = {
  sheets: ["round12/tram-two-way"],
  unitsPerPixel: 0.86,
  margin: 3,
  despillAll: true,
  edgeSide: "right",
};
// The wreck of the tram. Its standing wagon is as high as a wagon of the driving tram.
const WRECK_JOB = {
  sheets: ["round12/wreck-final"],
  unitsPerPixel: 0.3527,
  despillAll: true,
};

// The car and the money lie on one sheet, and each has its own paint.
const THINGS_JOB = {
  sheets: ["round7/things"],
  unitsPerPixel: 0.33,
  despillAll: true,
  middles: [460, 1327, null, null, null, null, null],
};

// The 4 views and the wreck of the tram of one city. Every city has the same sheets in its own paint.
function getTramJobs(city) {
  const folder = `tram/${city}`;
  const paints = TRAM_PAINTS[city];
  return [
    {
      ...TRAM_VIEWS_JOB,
      names: [[`${folder}/view-0`, `${folder}/view-15`, `${folder}/view-30`, `${folder}/view-45`]],
      paints,
    },
    { ...WRECK_JOB, names: [[`${folder}/wreck`]], paints },
  ];
}

export const JOBS = [
  ...Object.keys(TRAM_PAINTS).flatMap(getTramJobs),
  {
    // The dust of a crash.
    sheets: ["round7/wreck"],
    names: [[null, "effects/dust", null]],
    unitsPerPixel: 0.36,
    despillAll: true,
  },
  {
    // The player at the railway lever: the arms down, two steps of the arm to the lever, and the
    // pull from fully left to fully over (the signal turns green).
    sheets: ["round11/player-reach"],
    names: [
      [
        "player/rest",
        "player/reach-1",
        "player/reach-2",
        "player/pull-1",
        "player/pull-2",
        "player/pull-3",
        "player/pull-4",
      ],
    ],
    unitsPerPixel: 0.34,
    alignBase: true,
    quality: DOLL_QUALITY,
    paints: SKIN_PAINTS,
    levers: [
      { pivot: [327, 527], grip: [407, 370], top: [420, 345] },
      { pivot: [839, 527], grip: [919, 370], top: [932, 345] },
      { pivot: [1351, 527], grip: [1431, 370], top: [1444, 345] },
      { pivot: [1863, 527], grip: [1926, 403], top: [1962, 336] },
      { pivot: [2374, 527], grip: [2389, 399], top: [2402, 324] },
      { pivot: [2886, 527], grip: [2852, 408], top: [2833, 330] },
      { pivot: [3399, 527], grip: [3339, 428], top: [3296, 358] },
    ],
    leverSize: PLAYER_LEVER_SIZE,
  },
  {
    // The railway lever alone, for the icons on the answer cards (and the app icon). The sheet has
    // the signal light on the left, the player frames have it on the right, far from the player. So
    // the two sprites swap their lamps (lampBox), then both are mirrored. The sheet's first lever
    // (handle right, red lamp) takes the green lamp and becomes "pull" (handle left), the second
    // takes the red lamp and becomes "leave" (handle right).
    sheets: ["round2/lever-railway-new"],
    names: [["lever/pull", "lever/leave"]],
    unitsPerPixel: 0.3,
    alignBase: true,
    // The lamp in sprite pixels, before the mirror. The handle never enters this box.
    lampBox: { x: 8, y: 74, width: 48, height: 45 },
    levers: [
      { pivot: [455, 598], grip: [658, 298], top: [742, 170] },
      { pivot: [1347, 596], grip: [1135, 298], top: [1048, 170] },
    ],
    leverSize: { armWidth: 80, hub: 46, frame: { left: -375, right: 240, top: -230, bottom: 76 } },
  },
  {
    // 3 blood pieces for under the dead dolls. The first row of the sheet is not used.
    sheets: ["round2/dead-dolls-plain-and-blood"],
    names: [
      [
        null,
        null,
        null,
        null,
        null,
        "effects/blood-splash",
        "effects/blood-smear",
        "effects/blood-splat",
      ],
    ],
    unitsPerPixel: 0.45,
  },
  {
    // The lever without the player, for the player on the track: left while the hands are up, and
    // pulled after the hit.
    sheets: ["round9/levers-alone"],
    names: [["player/lever-left", "player/lever-pulled", null]],
    unitsPerPixel: 0.34,
    alignBase: true,
    levers: [
      { pivot: [327, 527], grip: [407, 370], top: [420, 345] },
      { pivot: [1350, 527], grip: [1306, 378], top: [1300, 353] },
    ],
    leverSize: PLAYER_LEVER_SIZE,
  },
  // The things on a track, whole and after the hit, and the loose notes that fly off.
  {
    ...THINGS_JOB,
    names: [["things/car", "things/car-wreck", null, null, null, null, null]],
    paints: CAR_PAINTS,
  },
  {
    ...THINGS_JOB,
    names: [
      [
        null,
        null,
        "things/bag",
        "things/bag-burst",
        "things/note-1",
        "things/note-2",
        "things/note-3",
      ],
    ],
    paints: MONEY_PAINTS,
  },
];

// The dolls: for each group one sheet for each picture, with the same dolls in reading order.
// folder: "tied" for the people on a track, who lie across the rails, or "untied" for the player at the
// lever and the passengers in the tram, who stand. An untied doll also has the steps of its hands.
// first: where the group starts on a sheet with more dolls, for each picture that does not start at the
// first one.
// unitsPerPixel: how many scene units one pixel of the worried sheet is, for all dolls or for each by its
// name ("all" is for the others). The calm and the crying ones get the length of the worried doll.
// deadUnitsPerPixel: the same for the dead sheet, where a tied doll shows its full length. Without it, the
// dead doll is as long as the worried one.
// paints: when they are not SKIN_PAINTS.
// gap: how many empty columns lie between two dolls at least, when it is less than 20.
export const DOLL_GROUPS = [
  {
    folder: "tied",
    names: ["mother", "child", "dad", "baby", "dog"],
    sheets: getTiedSheets("family"),
    unitsPerPixel: 0.213,
    deadUnitsPerPixel: 0.228,
    paints: [],
    gap: 10,
  },
  {
    folder: "tied",
    names: ["doll-1", "doll-2", "doll-3", "doll-4", "doll-5", "doll-6"],
    sheets: getTiedSheets("plain"),
    unitsPerPixel: 0.225,
    deadUnitsPerPixel: 0.25,
  },
  {
    folder: "tied",
    names: ["prisoner", "robber", "surgeon", "scientist", "old"],
    sheets: getTiedSheets("roles-1"),
    unitsPerPixel: 0.192,
    deadUnitsPerPixel: 0.25,
  },
  {
    folder: "tied",
    names: ["teacher", "nurse", "firefighter", "grandma", "beggar"],
    sheets: getTiedSheets("roles-2"),
    unitsPerPixel: 0.192,
    deadUnitsPerPixel: 0.25,
  },
  {
    folder: "tied",
    names: ["villain", "worker", "selfie", "pregnant", "homeless", "ceo"],
    sheets: getTiedSheets("roles-3"),
    unitsPerPixel: 0.21,
    deadUnitsPerPixel: 0.25,
  },
  {
    folder: "tied",
    names: ["boss", "teenager", "influencer-1", "influencer-2", "influencer-3", "you"],
    sheets: getTiedSheets("roles-4"),
    unitsPerPixel: 0.192,
    deadUnitsPerPixel: 0.25,
  },
  {
    // The passengers: the plain people of the lower track (cast.js). doll-1 is never one of them.
    folder: "untied",
    names: ["doll-2", "doll-3", "doll-4", "doll-5", "doll-6"],
    sheets: {
      calm: "round9/plain-calm",
      quarter: "round9/plain-quarter",
      half: "round9/plain-half",
      threequarter: "round9/plain-threequarter",
      worried: "round9/plain-worried",
      crying: "round9/plain-crying",
      dead: "round9/plain-dead",
    },
    first: { calm: 1, quarter: 1, half: 1, threequarter: 1, worried: 1, crying: 1, dead: 1 },
    unitsPerPixel: 0.267,
  },
  {
    // The player without the lever, as tall as in the player frames.
    folder: "untied",
    names: ["you"],
    sheets: {
      calm: "round8/you",
      quarter: "round9/you-quarter",
      half: "round8/you",
      threequarter: "round9/you-threequarter",
      worried: "round8/you",
      crying: "round8/you",
      dead: "round8/you",
    },
    first: { half: 1, worried: 2, crying: 3, dead: 4 },
    unitsPerPixel: 0.285,
  },
];

// The backdrops: what lies behind the tracks, as 3 panorama tiles that join into one loop. "hills" is for
// every tram without a city of its own here. Another name is a city of trams.js, and its tram drives in
// front of it. Only the land above the tracks is used: the scene draws its own ground and tracks. The
// night is the same tile with the light off, and the light stays on in the windows of the houses.
// The outer edges of a city's tiles come from the hills (BACKDROP_EDGE), so any two tiles join.
// clouds, windows: boxes around them, in sheet pixels. A tile has 2 clouds, each alone in the sky.
// skyHoles: places where the sky shows through a thing, such as the sails of the mill.
// whites: boxes around white things that were painted too cream, for WHITE_PAINTS.
// cloudEdge: where a cloud begins, as a share of how colorful the sky is. A sky with more grain near its
// clouds needs a higher one than the usual 1.15 to 1.4, or specks of it stay.
export const BACKDROPS = {
  hills: [
    {
      sheet: "round11/panorama-day-tile-1",
      clouds: [getBox(590, 0, 790, 100), getBox(1595, 0, 1810, 105)],
      windows: [getBox(1255, 130, 1380, 185)],
      skyHoles: [],
    },
    {
      sheet: "round11/panorama-day-tile-2",
      clouds: [getBox(490, 0, 655, 98), getBox(1435, 12, 1610, 121)],
      windows: [getBox(744, 148, 796, 184)],
      skyHoles: [getBox(675, 10, 865, 147), getBox(675, 147, 742, 190), getBox(798, 147, 865, 190)],
    },
    {
      sheet: "round11/panorama-day-tile-3",
      clouds: [getBox(455, 0, 630, 90), getBox(1385, 0, 1570, 90)],
      windows: [getBox(620, 125, 785, 175)],
      skyHoles: [],
    },
  ],
  oslo: [
    // The Opera House and the City Hall.
    {
      sheet: "round15/oslo-1",
      clouds: [getBox(607, 0, 775, 95), getBox(1634, 0, 1822, 102)],
      cloudEdge: [1.25, 1.45],
      windows: [
        getBox(1263, 183, 1298, 232),
        getBox(1312, 199, 1361, 230),
        getBox(1376, 164, 1410, 232),
      ],
      whites: [getBox(674, 160, 1064, 250)],
      skyHoles: [],
    },
    // The ski jump of Holmenkollen and the wooden houses of Damstredet. The light walls of the white house
    // would glow too, so there each window has its own box.
    {
      sheet: "round15/oslo-2",
      clouds: [getBox(500, 0, 650, 95), getBox(1446, 0, 1606, 118)],
      cloudEdge: [1.5, 1.8],
      windows: [
        getBox(751, 168, 788, 178),
        getBox(1200, 207, 1241, 221),
        getBox(1279, 201, 1316, 215),
        getBox(1355, 208, 1368, 221),
        getBox(1384, 208, 1397, 221),
        getBox(1436, 201, 1474, 215),
        getBox(1510, 207, 1550, 221),
      ],
      whites: [getBox(744, 158, 1078, 256), getBox(1342, 200, 1412, 242)],
      skyHoles: [],
    },
    // The Dyna lighthouse in the fjord and the buildings of Barcode.
    {
      sheet: "round15/oslo-3",
      clouds: [getBox(469, 0, 626, 87), getBox(1396, 0, 1560, 86)],
      cloudEdge: [1.3, 1.4],
      windows: [
        getBox(749, 203, 759, 215),
        getBox(770, 203, 781, 215),
        getBox(806, 189, 820, 201),
        ...getWindowGrid({ left: 1184.5, top: 176, stepX: 7.6, stepY: 11.9, columns: 3, rows: 4 }),
        getBox(1215, 180, 1250, 238),
        getBox(1255, 162, 1285, 238),
        ...getWindowGrid({ left: 1295, top: 182, stepX: 9, stepY: 11.9, columns: 3, rows: 4 }),
        getBox(1331, 160, 1361, 238),
        ...getWindowGrid({ left: 1372, top: 186, stepX: 8.4, stepY: 11.8, columns: 3, rows: 3 }),
        getBox(1405, 164, 1436, 238),
        getBox(1442, 173, 1476, 238),
      ],
      whites: [getBox(734, 165, 832, 228), getBox(940, 170, 1004, 224)],
      skyHoles: [],
    },
  ],
};

// The outer edges of a city's tile are those of the hills tile with the same number: all of it up to the
// first column from the edge (sheet pixels), and then it blends into the city's own land up to the second.
export const BACKDROP_EDGE = [30, 80];

// The boxes of the windows of a tall building with light walls: equal windows in rows and columns.
function getWindowGrid({ left, top, stepX, stepY, columns, rows }) {
  const [width, height] = [5.5, 7.5];
  return Array.from({ length: columns * rows }, (_, index) => {
    const x = left + (index % columns) * stepX;
    const y = top + Math.floor(index / columns) * stepY;
    return getBox(x, y, x + width, y + height);
  });
}

// The felt grass of the ground: a clean patch of tile 1 (sheet pixels), and its size in scene
// units (scene.css: .scene-ground). The patch is cut a little bigger, so its edges can blend
// into each other.
export const GROUND = { x: 20, y: 370, width: 543, height: 170, blend: 60 };

// The track sheet: a turnout with straight ends, and a buffer stop on a short end piece. Each part
// is a box in sheet pixels, cut at gaps between sleepers, with the rails' middle line at railsY.
// gravelEnds: from x to x, everything below y goes, so the edge of the gravel runs on in one line.
// The turnout's lower track lies 224.5 sheet pixels below its main track: that is one STEP.
export const TRACK_SHEET = "round4/track-and-turnout";
const MAIN_RAILS_Y = 493;
const TURNOUT_BOX = { left: 211.5, right: 1091.5 };
export const TRACK_UNITS_PER_PIXEL = STEP / 224.5;
export const TRACK_PARTS = [
  // 3 sleepers of the turnout's straight main track, repeated for every straight track.
  {
    name: "tracks/straight",
    left: 1013.5,
    right: 1249.5,
    top: 435,
    bottom: 590,
    railsY: MAIN_RAILS_Y,
  },
  {
    name: "tracks/turnout",
    ...TURNOUT_BOX,
    top: 435,
    bottom: 815,
    railsY: MAIN_RAILS_Y,
    // Its gravel is painted a little deeper than the gravel of the straight piece (577).
    gravelEnds: [
      { from: 211.5, to: 329, y: 577 },
      { from: 690, to: 1091.5, y: 577 + 224.5 },
    ],
  },
  { name: "tracks/buffer-stop", left: 1193, right: 1400, top: 875, bottom: 1050, railsY: 953.75 },
];

// The piece of the turnout that swings to the lower track (swing-track.js), in sheet pixels. The sheet
// "ground" is the turnout painted again without rails.
// way: the tram's way to the lower track. curveShare: the painted rails turn down this much of it.
// from, length: where the piece starts, and how long it is. Its end meets the main track, or the
// lower one.
// area: here the ground shows without the painted rails. It goes around everything that moves.
// fixed: a bit of the main rails in this area that stays.
// rail: the straight rails of the main track, to copy the steel from. rows: both rails. headHeight:
// the shiny top of a rail. headFrom, headLength: a long piece of it. sideFrom, sideTo: here no sleeper
// is behind the side of a rail.
const PIXELS_ACROSS = (TURNOUT_BOX.right - TURNOUT_BOX.left) / (TURNOUT.right - TURNOUT.left);
const toSheet = ([x, y]) => [
  TURNOUT_BOX.left + (x - TURNOUT.left) * PIXELS_ACROSS,
  MAIN_RAILS_Y + (y - getTrackY("top")) / TRACK_UNITS_PER_PIXEL,
];
export const SWING = {
  ground: "round14/turnout-bed",
  pictures: SWING_FRAMES.length,
  way: BRANCH_POINTS.map(toSheet),
  curveShare: 0.955,
  from: 290,
  length: 303,
  area: [
    [290, 435],
    [593, 435],
    [593, 474],
    [616, 474],
    [616, 504],
    [593, 504],
    [593, 551],
    [603, 553],
    [518, 641],
    [480, 660],
    [290, 585],
  ],
  fixed: [
    [592, MAIN_RAILS_Y],
    [618, MAIN_RAILS_Y],
  ],
  railsY: MAIN_RAILS_Y,
  rail: {
    rows: [
      { top: 459, bottom: 486 },
      { top: 516, bottom: 543 },
    ],
    headHeight: 13,
    headFrom: 1000,
    headLength: 240,
    sideFrom: 1080,
    sideTo: 1106,
    jointWidth: 1.5,
  },
};
// The piece in each of its pictures: the left half of the turnout.
export const SWING_PARTS = SWING_FRAMES.map((name) => ({
  name,
  left: TURNOUT_BOX.left,
  right: (TURNOUT_BOX.left + TURNOUT_BOX.right) / 2,
  top: 435,
  bottom: 665,
  railsY: MAIN_RAILS_Y,
}));

// How wide the track and the turnout are in the scene, so their sleepers line up with each
// other and with the tiles (geometry.js). The buffer stop keeps the sheet's shape.
export const TRACK_PART_WIDTHS = {
  "tracks/straight": TRACK_PIECE_WIDTH,
  "tracks/turnout": TURNOUT.right - TURNOUT.left,
  ...Object.fromEntries(SWING_FRAMES.map((name) => [name, (TURNOUT.right - TURNOUT.left) / 2])),
};

function getBox(left, top, right, bottom) {
  return { left, top, right, bottom };
}

function getTiedSheets(group) {
  const states = ["calm", "worried", "crying", "dead"];
  return Object.fromEntries(states.map((state) => [state, `round14/bound-${group}-${state}`]));
}
