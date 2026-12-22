// What lies where on the painted sheets, and how big and sharp each picture gets: the data that
// cut-sprites.js works with. From top to bottom: the sizes and the qualities, the sheets with one cut
// layout (the jobs), the dolls, the panorama tiles, the ground, the plants and the tracks.
import {
  BLADES,
  STEP,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "../../client/src/components/scene/geometry.js";
import { CAR_PAINTS, MONEY_PAINTS, NIGHT_PLANTS, SKIN_PAINTS, TRAM_PAINTS } from "./palette.js";

// Image pixels per scene unit. A scene unit is one pixel of a painted panorama tile (2172 x 724).
// The scene on a laptop shows up to about 0.45 CSS px per unit, so 0.9 is 2x for sharp screens.
export const PX_PER_UNIT = 0.9;
// The same for the dolls in the group photo of the end screen. They stand still and are looked at for
// longer, and a small group is bigger than in the scene.
export const STANDING_PX_PER_UNIT = 1.6;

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
// unitsPerPixel: how many scene units one pixel of the scared sheet is, for all dolls or for each by its
// name ("all" is for the others). The other living ones get the length of the scared doll.
// deadUnitsPerPixel: the same for the dead sheet, where a tied doll shows its full length. Without it, the
// dead doll is as long as the scared one.
// paints: when they are not SKIN_PAINTS.
// bloodless: the dolls that lie there without blood.
// gap: how many empty columns lie between two dolls at least, when it is less than 20.
export const DOLL_GROUPS = [
  {
    folder: "tied",
    names: ["mother", "child", "dad", "baby", "dog"],
    sheets: getTiedSheets("family"),
    unitsPerPixel: 0.213,
    deadUnitsPerPixel: 0.228,
    paints: [],
    bloodless: ["child", "baby", "dog"],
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
    unitsPerPixel: 0.19,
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
      scared: "round9/plain-worried",
      crying: "round9/plain-crying",
      dead: "round9/plain-dead",
    },
    first: { calm: 1, quarter: 1, half: 1, threequarter: 1, scared: 1, crying: 1, dead: 1 },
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
      scared: "round8/you",
      crying: "round8/you",
      dead: "round8/you",
    },
    first: { half: 1, scared: 2, crying: 3, dead: 4 },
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
export const HILLS = [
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
];

// The outer edges of a city's tile are those of the hills tile with the same number: all of it up to the
// first column from the edge (sheet pixels), and then it blends into the city's own land up to the second.
export const BACKDROP_EDGE = [30, 80];

// The grass of the ground (ground.js), a summer meadow: three pictures on top of each other. Their sizes are
// GROUND_SIZES in geometry.js.
// sheets: the painted sheets, each at its own scale. lawn: even blades. fine: finer blades of mixed lengths.
//   waves: sun and shade in broad waves.
// farScale: how big the grass of the far land is, next to the ground.
// blades: the grass itself.
//   layers: the sheets that are in it. share: how much the blades of a sheet stand out. scale: the sheet pixels
//   in a unit. blend: the sheet pixels where the two ends of the piece run into each other. flatten: light and
//   dark areas wider than about this many units go, so no blotches show.
//   ownColor: how much of its own color a blade keeps. warm: how much redder, greener and bluer a light tip is.
//   single: slim blades that stand out, a few sorts: how many, their sizes, how far they lean in degrees, how
//   solid they are, and their colors. shade, rootFade: see paintBlade in sheet-tools.js.
//   night: how much more a light tip and a dark gap stand out with the light off.
//   darkestBlade: how light the darkest blade is, next to the average.
// waves: piece: the part of the sheet, in its pixels. soft: how far the painted blades in it blur, across and
//   down. rags: a blade lighter than from gets the sun of up to most units lower, for ragged edges. day, night:
//   the color of the shade and of the sun, times the color of the grass.
// light: the soft light over the stage. shade: its darkest color, times the grass. areas: how big its areas
//   are, and how much they count.
// pxPerUnit: the pixels in a unit, less for what is soft. quality: of the WebP.
export const GROUND = {
  sheets: { lawn: "round32/a-lawn", fine: "round32/b-static", waves: "round32/c-meadow-2" },
  farScale: 0.5,
  blades: {
    layers: [
      { sheet: "lawn", share: 0.34, scale: 1.5, blend: 90, flatten: 26 },
      { sheet: "fine", share: 0.28, scale: 1.88, blend: 80, flatten: 30 },
    ],
    ownColor: 0.8,
    warm: [0.12, 0, -0.05],
    seed: 7,
    single: [
      {
        count: 300,
        length: [12, 30],
        width: [1.8, 3],
        lean: 26,
        alpha: 0.6,
        colors: [
          [176, 206, 96],
          [164, 198, 84],
          [186, 208, 116],
          [186, 192, 112],
        ],
      },
      {
        count: 220,
        length: [12, 28],
        width: [1.8, 3],
        lean: 26,
        alpha: 0.6,
        colors: [
          [84, 126, 46],
          [96, 140, 52],
        ],
      },
    ],
    shade: [0.86, 1.06],
    rootFade: 0.4,
    night: { tips: 2.4, gaps: 1.5 },
    darkestBlade: 0.84,
    quality: 0.5,
  },
  waves: {
    piece: { width: 1990, height: 600, blend: 124 },
    soft: [6, 4],
    rags: { from: 0.93, gain: 90, most: 22 },
    day: { shade: [0.64, 0.8, 0.72], sun: [1.17, 1.1, 1] },
    night: { shade: [0.7, 0.8, 0.76], sun: [1.02, 1.08, 1] },
    pxPerUnit: 0.5,
    quality: 0.5,
  },
  light: {
    shade: [0.84, 0.9, 0.88],
    areas: [
      { across: 550, down: 105, weight: 1 },
      { across: 244, down: 52, weight: 0.35 },
      { across: 917, down: 140, weight: 0.45 },
    ],
    seed: 21,
    pxPerUnit: 0.1,
    quality: 0.9,
  },
};

// The soft shade on the grass around the gravel of the tracks (ground.js): how far it reaches in units, how
// solid it is, its color (darker than the grass at night, as it is the same picture by day and by night), over
// how many units it ends at the edge of its picture, and the pixels in a unit.
export const TRACK_SHADE = {
  reach: 13,
  strength: 0.44,
  color: [14, 34, 6],
  fade: 13,
  pxPerUnit: 0.15,
  quality: 0.6,
};

// The grass blades in front of the bottom edge of what lies on the grass (grass-blades.js), in units.
// height: the longest blade above the base line. width: from the thinnest blade to the widest. lean: how
// far a blade can lean, in degrees. shade, rootFade: see paintBlade in sheet-tools.js. density: blades for each unit along the base line. alphaSteps:
// how many steps of see-through. quality: of the WebP; each blade is a few pixels, so a low one looks
// the same.
// A strip (GRASS_STRIPS): the roots lie from 1 unit to rootBand in front of the base line, so the blades
// are whole where they cross it and hide the bottom edge. margin: the room at each end for a blade that
// leans out. endShare: the share at each end where the blades get fewer and shorter.
// trackEdges: at each kind of gravel edge, the share of the density, how far the roots are from the edge
// (out into the grass is more than 0), and the lengths as a share of height. creep: the short blades in
// the gravel at the near edge and the sides.
// clumps: the grass along an edge grows in clumps. waves: [length in units, weight] of the soft waves that
// make them. thin, thick: the density in a thin spot and in a clump, as a share of density. shortest:
// the length of the blades in a thin spot, as a share of those in a clump.
export const GRASS_BLADES = {
  height: 21,
  width: [1.7, 3.2],
  lean: 34,
  shade: [0.84, 1.26],
  rootFade: 0.35,
  density: 1.5,
  alphaSteps: 3,
  quality: 0.5,
  rootBand: 8,
  margin: 6,
  endShare: 0.22,
  trackEdges: {
    near: { share: 0.77, out: [-1, 8], lengths: [0.4, 1] },
    side: { share: 0.55, out: [0, 8], lengths: [0.3, 0.75] },
    far: { share: 0.2, out: [-2, -0.5], lengths: [0.2, 0.45] },
    creep: { share: 0.3, out: [-7, -1], lengths: [0.15, 0.4] },
  },
  clumps: {
    waves: [
      [150, 1],
      [60, 0.8],
      [24, 0.5],
    ],
    thin: 0.3,
    thick: 1.8,
    shortest: 0.4,
  },
};

// The strips of blades for the things on the grass: a few of each width in units, so two of them side by
// side do not look copied. GrassFringe.jsx picks the nearest width and stretches it to the thing.
export const GRASS_STRIPS = [
  { size: "medium", width: 130 },
  { size: "large", width: 260 },
].flatMap(({ size, width }) =>
  [1, 2, 3].map((number) => ({ name: `${size}-${number}`, width, seed: width * 10 + number })),
);

// The plants in the grass, the single flowers and the wild ones: green-screen sheets, each with a plant in each
// cell, in this order. null: a plant that the game does not use. columnEnds, rowEnds: the sheet pixels where
// each column and each row of cells ends. All plants of a sheet get one scale. A person on a track is about
// 60 units wide and 85 tall. night: how dark they get (palette.js).
export const PLANT_SHEETS = [
  {
    source: "round17/single-flowers-leaves",
    columnEnds: [444, 887, 1331, 1774],
    rowEnds: [444, 887],
    unitsPerPixel: 0.0963,
    night: NIGHT_PLANTS,
    plants: ["daisy", "buttercup", "poppy", "cornflower", "cosmos", "violet", "marigold", "tulip"],
  },
  {
    source: "round31/plants-1",
    columnEnds: [488, 880, 1270, 1774],
    rowEnds: [450, 887],
    unitsPerPixel: 0.26,
    night: NIGHT_PLANTS,
    plants: ["fern", "bush", "meadow-grass", "berries", "hosta", "clover", "stone", null],
  },
  {
    source: "round31/plants-2",
    columnEnds: [590, 1160, 1774],
    rowEnds: [403, 887],
    unitsPerPixel: 0.237,
    night: NIGHT_PLANTS,
    plants: ["leafy-bush", "tall-grass", "blossom-bush", "feather-grass", "low-fern", "heather"],
  },
];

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

// The turnout without its switch blades, and each blade as its own picture (turnout-blades.js), in
// sheet pixels. The ground under the blades: band, the main track from the stock rail down to the
// straight blade, comes from 4 sleepers further right (shift), and bed, under the straight blade,
// from the sheet "ground", the turnout painted again without rails. stockHead: the rail under the
// straight blade. blades: the outline of each blade, in the order of BLADES in geometry.js, from its
// tip to its heel at x 473.5 and back. A blade reaches 1 pixel past its heel, over the fixed rail,
// and the ground under it stops 1 pixel before, so no seam shows when it turns. jointWidth: its heel
// end is dark, like the joint of two rails.
const BLADE_HEEL = 473.5;
const BLADE_OUTLINES = {
  "tracks/blade-curved": [
    [317, 473],
    [322, 472],
    [340, 471.3],
    [360, 470.7],
    [380, 470.7],
    [400, 471.3],
    [410, 472.5],
    [420, 474.3],
    [430, 476.6],
    [440, 479.3],
    [450, 482.3],
    [460, 485.3],
    [468, 488],
    [BLADE_HEEL + 1, 489.8],
    [BLADE_HEEL + 1, 515],
    [468, 514.5],
    [460, 512],
    [448, 508],
    [440, 505],
    [420, 501],
    [400, 497.5],
    [380, 494],
    [360, 491],
    [340, 487],
    [330, 486.5],
    [322, 485],
    [317, 480],
  ],
  "tracks/blade-straight": [
    [317, 515.5],
    [330, 514.6],
    [400, 514.6],
    [440, 514.8],
    [BLADE_HEEL + 1, 515],
    [BLADE_HEEL + 1, 541],
    [460, 541.5],
    [452, 539.5],
    [444, 535.5],
    [440, 533],
    [420, 529],
    [400, 528],
    [380, 526],
    [360, 523],
    [340, 519.8],
    [324, 517.8],
    [317, 516.5],
  ],
};
export const TURNOUT_ART = {
  ground: "round14/turnout-bed",
  band: {
    area: [
      [303, 458],
      [BLADE_HEEL - 1, 458],
      [BLADE_HEEL - 1, 515],
      [303, 515],
    ],
    shift: 315,
  },
  bed: [
    [315, 513],
    [BLADE_HEEL - 1, 513],
    [BLADE_HEEL - 1, 541],
    [460, 541.5],
    [452, 539.5],
    [444, 535.5],
    [440, 533],
    [420, 529],
    [400, 528],
    [380, 526],
    [360, 523],
    [340, 519.8],
    [324, 517.8],
    [315, 516.5],
  ],
  // The top of the curved stock rail, where the straight blade hid it: for each column, the head of
  // the main track's near rail (from row sourceTop, shift further right) is copied to the row of tops.
  stockHead: {
    tops: [
      [318, 516],
      [364, 517],
      [380, 518],
      [396, 521],
      [404, 523],
      [412, 525],
      [420, 528],
      [436, 533],
    ],
    sourceTop: 516,
    height: 10,
    shift: 315,
  },
  blades: BLADES.map(({ name }) => BLADE_OUTLINES[name]),
  heelX: BLADE_HEEL + 1,
  jointWidth: 1.5,
};
// The blades are cut with the same left, top and rails' line as the turnout, so they lie on it.
const BLADE_BOX = { left: TURNOUT_BOX.left, right: BLADE_HEEL + 2, top: 435, bottom: 545 };
export const BLADE_PARTS = BLADES.map(({ name }) => ({
  name,
  ...BLADE_BOX,
  railsY: MAIN_RAILS_Y,
}));

// How wide the track, the turnout and the blades are in the scene, so their sleepers line up with
// each other and with the tiles (geometry.js). The buffer stop keeps the sheet's shape.
const TURNOUT_UNITS_PER_PIXEL =
  (TURNOUT.right - TURNOUT.left) / (TURNOUT_BOX.right - TURNOUT_BOX.left);
export const TRACK_PART_WIDTHS = {
  "tracks/straight": TRACK_PIECE_WIDTH,
  "tracks/turnout": TURNOUT.right - TURNOUT.left,
  ...Object.fromEntries(
    BLADES.map(({ name }) => [name, (BLADE_BOX.right - BLADE_BOX.left) * TURNOUT_UNITS_PER_PIXEL]),
  ),
};

// The borders between a backdrop and the grass band (cut-borders.js): strips painted on green, each
// repeated a whole number of times across a tile, so it runs on over every join. rows: the sheet rows of
// the strip. start: the sheet x where a period starts. period: how many sheet pixels later the strip looks
// like its start again. A period starts on a post or a bollard, or between two blocks, where possible: a
// tile that is mirrored (Backdrop.jsx) then meets the next one there with no seam. Two periods meet in a
// seam that follows the path where they agree best, over BORDER_SEAM pixels. height: in scene units.
export const BORDER_STRIPS = {
  "istanbul-quay": {
    sheet: "round19/istanbul-borders",
    rows: [103, 299],
    start: 358,
    period: 1058,
    height: 34,
  },
  "lisbon-quay": {
    sheet: "round19/lisbon-borders",
    rows: [359, 534],
    start: 242,
    period: 1289,
    height: 30,
  },
  "melbourne-quay": {
    sheet: "round19/melbourne-borders",
    rows: [86, 274],
    start: 443,
    period: 900,
    height: 34,
  },
  "oslo-quay": {
    sheet: "round19/oslo-borders",
    rows: [25, 173],
    start: 12,
    period: 1387,
    height: 27,
  },
  "dry-stone-wall": {
    sheet: "round19/countryside-borders",
    rows: [106, 249],
    start: 12,
    period: 948,
    height: 22,
  },
};
export const BORDER_SEAM = 48;
// The stone pillar on the join of two tiles whose borders differ, after a derail: box in sheet pixels,
// height in scene units, a little higher than the highest border.
export const BORDER_PILLAR = {
  sheet: "round19/border-pillars",
  box: getBox(234, 358, 383, 712),
  height: 40,
};
// The border is near the grass band, so it is sharper than the far land.
export const BORDER_PX_PER_UNIT = 2;
export const BORDER_QUALITY = 0.9;

export function getBox(left, top, right, bottom) {
  return { left, top, right, bottom };
}

// The tied sheets of a group: 2 coils on the chest with a knot, 2 at the elbows, 2 at the ankles. The
// dead keep the same rope.
function getTiedSheets(group) {
  const states = ["calm", "scared", "relieved", "watching", "crying", "dead"];
  return Object.fromEntries(states.map((state) => [state, `round30/tied-${group}-${state}`]));
}
