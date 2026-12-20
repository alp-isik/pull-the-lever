// What lies where on the painted sheets, and how big and sharp each picture gets: the data that
// cut-sprites.js works with. From top to bottom: the sizes and the qualities, the sheets with one cut
// layout (the jobs), the dolls, the panorama tiles, the ground and the tracks.
import { STEP, TRACK_PIECE_WIDTH, TURNOUT } from "../../client/src/components/scene/geometry.js";
import { CAR_PAINTS, SKIN_PAINTS, TRAM_PAINTS } from "./palette.js";

// Image pixels per scene unit. A scene unit is one pixel of a painted panorama tile (2172 x 724).
// The scene on a laptop shows up to about 0.45 CSS px per unit, so 0.9 is 2x for sharp screens.
export const PX_PER_UNIT = 0.9;

export const BACKDROP_QUALITY = 0.78;
export const SPRITE_QUALITY = 0.85;
// For the dolls and the player: a question loads up to 10 dolls with 7 pictures each. This looks the
// same as SPRITE_QUALITY, also on a phone screen at 3x density, and is almost a quarter smaller.
export const DOLL_QUALITY = 0.65;

// The edge of a sprite is its outline on one side: one x for each band of this many rows. With the
// edges, the drive finds when the tram touches a doll or a thing (tram-pose.js).
export const EDGE_BAND = 5;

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
  {
    // The things on a track, whole and after the hit, and the loose notes that fly off.
    sheets: ["round7/things"],
    names: [
      [
        "things/car",
        "things/car-wreck",
        "things/bag",
        "things/bag-burst",
        "things/note-1",
        "things/note-2",
        "things/note-3",
      ],
    ],
    unitsPerPixel: 0.33,
    despillAll: true,
    paints: CAR_PAINTS,
    middles: [460, 1327, null, null, null, null, null],
  },
];

// The pictures of a doll. It stands in all but the last: the hands go up from calm to worried (StandingDoll.jsx).
const DOLL_STATES = ["calm", "quarter", "half", "threequarter", "worried", "crying", "dead"];

// The dolls: for each group one sheet for each state, with the same dolls in reading order.
// first: where the group starts on a sheet with more dolls, for each state that does not start at
// the first one. The steps of the hands can be missing.
// unitsPerPixel: how many scene units one pixel of the worried sheet is. The other states get the
// length of the worried doll. The groups differ a little, so the dolls have about the same height.
// ownUnitsPerPixel: for a doll that needs another size than its group.
export const DOLL_GROUPS = [
  {
    names: ["doll-1", "doll-2", "doll-3", "doll-4", "doll-5", "doll-6"],
    sheets: groupSheets("round9/plain"),
    unitsPerPixel: 0.267,
  },
  {
    names: ["villain", "worker", "selfie", "child", "pregnant"],
    sheets: groupSheets("round9/roles-1"),
    unitsPerPixel: 0.262,
  },
  {
    names: ["prisoner", "robber", "surgeon", "scientist", "old", "mother"],
    sheets: groupSheets("round9/roles-2"),
    unitsPerPixel: 0.26,
  },
  {
    names: ["homeless", "ceo", "boss", "teenager", "dad"],
    sheets: groupSheets("round9/dolls-a"),
    unitsPerPixel: 0.2575,
  },
  {
    names: ["teacher", "nurse", "firefighter", "grandma", "baby", "beggar"],
    sheets: groupSheets("round9/dolls-b"),
    unitsPerPixel: 0.2735,
    ownUnitsPerPixel: { baby: 0.285 },
  },
  {
    names: ["influencer-1", "influencer-2", "influencer-3"],
    sheets: groupSheets("round11/influencers"),
    unitsPerPixel: 0.244,
  },
  {
    // The player without the lever, as tall as in the player frames.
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
  {
    // The dog has no hands to raise.
    names: ["dog"],
    sheets: { calm: "round7/dog", worried: "round7/dog", crying: "round7/dog", dead: "round7/dog" },
    first: { worried: 1, crying: 2, dead: 3 },
    unitsPerPixel: 0.2575,
  },
];

// The panorama tiles. Only their far hills are used: the scene draws its own ground and tracks. The
// night is the same tile with the light off, and the light stays on in the windows of the houses.
// clouds, windows: boxes around them, in sheet pixels. skyHoles: places where the sky shows through a
// thing, such as the sails of the mill.
export const TILES = [
  {
    clouds: [getBox(590, 0, 790, 100), getBox(1595, 0, 1810, 105)],
    windows: [getBox(1255, 130, 1380, 185)],
    skyHoles: [],
  },
  {
    clouds: [getBox(490, 0, 655, 98), getBox(1435, 12, 1610, 121)],
    windows: [getBox(744, 148, 796, 184)],
    skyHoles: [getBox(675, 10, 865, 147), getBox(675, 147, 742, 190), getBox(798, 147, 865, 190)],
  },
  {
    clouds: [getBox(455, 0, 630, 90), getBox(1385, 0, 1570, 90)],
    windows: [getBox(620, 125, 785, 175)],
    skyHoles: [],
  },
];
// The felt grass of the ground: a clean patch of tile 1 (sheet pixels), and its size in scene
// units (scene.css: .scene-ground). The patch is cut a little bigger, so its edges can blend
// into each other.
export const GROUND = { x: 20, y: 370, width: 543, height: 170, blend: 60 };

// The track sheet: a turnout with straight ends, and a buffer stop on a short end piece. Each part
// is a box in sheet pixels, cut at gaps between sleepers, with the rails' middle line at railsY.
// gravelEnds: from x to x, everything below y goes, so the edge of the gravel runs on in one line.
// The turnout's lower track lies 224.5 sheet pixels below its main track: that is one STEP.
export const TRACK_SHEET = "round4/track-and-turnout";
export const TRACK_UNITS_PER_PIXEL = STEP / 224.5;
export const TRACK_PARTS = [
  // 3 sleepers of the turnout's straight main track, repeated for every straight track.
  { name: "tracks/straight", left: 1013.5, right: 1249.5, top: 435, bottom: 590, railsY: 493 },
  {
    name: "tracks/turnout",
    left: 211.5,
    right: 1091.5,
    top: 435,
    bottom: 815,
    railsY: 493,
    // Its gravel is painted a little deeper than the gravel of the straight piece (577).
    gravelEnds: [
      { from: 211.5, to: 329, y: 577 },
      { from: 690, to: 1091.5, y: 577 + 224.5 },
    ],
  },
  { name: "tracks/buffer-stop", left: 1193, right: 1400, top: 875, bottom: 1050, railsY: 953.75 },
];
// How wide the track and the turnout are in the scene, so their sleepers line up with each
// other and with the tiles (geometry.js). The buffer stop keeps the sheet's shape.
export const TRACK_PART_WIDTHS = {
  "tracks/straight": TRACK_PIECE_WIDTH,
  "tracks/turnout": TURNOUT.right - TURNOUT.left,
};

function getBox(left, top, right, bottom) {
  return { left, top, right, bottom };
}

// The sheets of a group that has one for every state.
function groupSheets(group) {
  return Object.fromEntries(DOLL_STATES.map((state) => [state, `${group}-${state}`]));
}
