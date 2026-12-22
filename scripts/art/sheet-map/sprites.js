// The sheets with the tram, the player, the lever, the things and the effects (cut/sprites.js).
import { CAR_PAINTS, MONEY_PAINTS, SKIN_PAINTS, TRAM_PAINTS } from "../palette.js";
import { DOLL_QUALITY } from "./sizes.js";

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
