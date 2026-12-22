// The sheet with the tracks, and the outlines of the switch blades (cut/track-parts.js, cut/turnout-blades.js).
import {
  BLADES,
  STEP,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "../../../client/src/components/scene/geometry.js";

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
