// Where things are in the painted scene, in scene units: one unit is one pixel of a painted tile (2172 x 724). Each
// dilemma has its own tile, and the tiles join side by side. Every tile has a main track straight across, and a lower
// track that leaves it at the turnout and runs on below it. After a pull, the lower track is the main track of the next
// tile, one step lower. The track the tram did not take ends at a buffer stop.
// What differs between a phone and a wider screen, such as the place of the lever, is in stagings.js.
import { sampleCurve } from "./route.js";

export const TILE_WIDTH = 2172;
export const SCENE_HEIGHT = 724;
// The tile before this dilemma's tile, this one, where x is 0, and the next one.
export const STAGE = { left: -TILE_WIDTH, width: 3 * TILE_WIDTH };

// The middle line of each track's rails, and how far the lower track lies below the main track.
export const MAIN_Y = 315;
export const STEP = 170;
const LOWER_Y = MAIN_Y + STEP;

// Whole sleepers across one tile, so the tracks of two tiles join without a jump. Every straight track is one repeated
// image of 3 sleepers (tracks/straight.webp), from x 0.
const SLEEPER_STEP = TILE_WIDTH / 36;
export const TRACK_PIECE_WIDTH = 3 * SLEEPER_STEP;
// The grass along them is one picture as wide as a tile, so its clumps never repeat in sight.
export const TRACK_GRASS_PIECES = TILE_WIDTH / TRACK_PIECE_WIDTH;
// The soft shade under the tracks reaches this far past the picture of a track part, above and below it, and past the
// buffer stop.
export const SHADE_ROOM = 48;
// The three pictures of the grass, on top of each other (.scene-ground in scene.css, which copies these sizes). A width
// goes a whole number of times into 3 tiles, so the grass loops with the backdrop.
export const GROUND_SIZES = {
  light: { width: STAGE.width, height: 5 * STEP },
  waves: { width: TILE_WIDTH, height: 4 * STEP },
  blades: { width: TILE_WIDTH / 3, height: 2 * STEP },
};
// The painted turnout starts and ends at a gap between sleepers, so the straight tracks join it without a jump.
export const TURNOUT = { left: 10 * SLEEPER_STEP, right: 21 * SLEEPER_STEP };
// The buffer stop. Both tracks run on out of sight before the vote, so it can wait until the tram has picked one. In the
// next question it is out of sight again, on the left (client/test/next-question.test.js).
export const TRACK_END_X = 32 * SLEEPER_STEP;
// In a round with no tile before it, the main track starts earlier: a wide, low window shows 60 units more than this tile.
export const EARLY_TRACK_START_X = -2 * TRACK_PIECE_WIDTH;
export const PAINTING_HEIGHT = 272;
// The painting lies this much higher on the stage than the ground. So a band of grass lies between the houses and the
// main track, where a doll or a thing thrown off the main track lands.
export const FAR_LIFT = 86;
// The end of each tile of a painting also shows the start of the next tile, this wide, so no line shows where they join.
export const PAINTING_OVERLAP = 4;
// In these rows the meadow of a painting goes over into the grass of the ground, which is whole there (.scene-near).
export const MEADOW_FADE = [253, 261];

// A straight track goes this far under the turnout, or a thin line of grass shows where they meet.
const TURNOUT_OVERLAP = 2;

// The tracks of one tile, each as its rails' middle line from x to x, without the turnout. endSide: the track the tram
// took, which runs on to the next tile, or null before the vote. startX: where the main track starts.
export function getStraightTracks(endSide, startX = 0) {
  const ends = {
    top: endSide === "top" ? TILE_WIDTH : TRACK_END_X,
    bottom: endSide === "bottom" ? TILE_WIDTH : TRACK_END_X,
  };
  return [
    { y: MAIN_Y, from: startX, to: TURNOUT.left + TURNOUT_OVERLAP },
    { y: MAIN_Y, from: TURNOUT.right - TURNOUT_OVERLAP, to: ends.top },
    { y: LOWER_Y, from: TURNOUT.right - TURNOUT_OVERLAP, to: ends.bottom },
  ];
}

export function getTrackY(side) {
  if (side === "top") {
    return MAIN_Y;
  }
  return LOWER_Y;
}

// Where the lower track leaves the main track (the blade tips of the painted turnout), and its curve as a cubic Bézier
// curve (start, two control points, end), fitted to the middle of the painted rails.
const BRANCH_X = TURNOUT.left + 89;
const BRANCH_CURVE = [
  [BRANCH_X, MAIN_Y],
  [BRANCH_X + 195, MAIN_Y],
  [BRANCH_X + 195, LOWER_Y],
  [BRANCH_X + 355, LOWER_Y],
];

// The way from the main track down to the lower one.
export const BRANCH_POINTS = [[BRANCH_X, MAIN_Y], ...sampleCurve(BRANCH_CURVE, 60)];

// A thing on a track touches it this far below the rails' middle line.
const BASE_BELOW_RAILS = 14;

export function getBaseY(side) {
  return getTrackY(side) + BASE_BELOW_RAILS;
}

// The people lie on their back across the rails, the head at the far rail and the legs over the near one. Their soles
// are this far below the rails' middle line.
const SOLES_BELOW_RAILS = 37.5;

export function getSolesY(side) {
  return getTrackY(side) + SOLES_BELOW_RAILS;
}

// The tram waits here, before the turnout. Where it stops after a vote: stagings.js.
export const WAIT_X = 470;

// The dolls of both tracks lie in a row around the same middle, so a smaller group lies under the middle of a bigger one.
export const DOLL_MIDDLE_X = 1210;
const DOLL_GAP = 83;

export function getDollX(count, index) {
  return DOLL_MIDDLE_X + (index - (count - 1) / 2) * DOLL_GAP;
}

// How high a hit doll flies above the straight way to its spot. Off the main track it flies up onto the band of grass,
// so a lower arc is enough.
export const FLIGHT_HEIGHT = { top: 50, bottom: 90 };

// For the label "You" the player stands with the lever on the lower track: the body on the middle of the row, at the
// near rail, so the tram passes behind the lever.
export const PLAYER_ON_TRACK = { x: DOLL_MIDDLE_X + 45, y: 512 };
// The middle of the base of that lever, from the middle of the base of the two.
export const LEVER_OFFSET_X = 25;

// The cut keeps a margin of about this much around each sprite.
export const SPRITE_MARGIN = 2;

// After the drive, a window that shows at least this many units shows everything from the lever to the buffer stop, with
// the camera in the middle of them (scene.css copies the width).
export const WHOLE_ROUND = { middleX: 1320, width: 1790 };
// A narrower one starts here at the earliest, right of the lever, so it never shows half of it.
export const LEVER_END_X = 650;

// The derailed tram leaves the rails on the turnout's curve, lands on the grass in front of the lower track and slides on
// to its rest. So that track stays free for the next tram. land, rest: the middle of the tram's base.
export const DERAIL = {
  leaveX: 850,
  land: { x: 1005, y: 570 },
  rest: { x: 1090, y: 630 },
};

// A passenger in a window of the tram is this big next to a doll on a track, and grows to the full size on the way out.
export const PASSENGER_SCALE = 0.6;

export function getPassengerExit() {
  return { x: DERAIL.land.x + 60, y: DERAIL.land.y };
}

// The two switch blades: the thin rails at the start of the turnout, cut out of its painting. The curved one leads to the
// lower track, and the straight one along the main track. The one of the track that the turnout is set for (closesFor)
// lies against its rail, and the other one stands away from it, with a gap. heel: where the blade joins the fixed rails
// and turns, in the middle of its top.
const BLADE_HEEL_X = TURNOUT.left + 196.5;
export const BLADES = [
  { name: "tracks/blade-curved", heel: [BLADE_HEEL_X, MAIN_Y + 1], closesFor: "bottom" },
  { name: "tracks/blade-straight", heel: [BLADE_HEEL_X, MAIN_Y + 21], closesFor: "top" },
];
// From its tip to its heel, and how far its tip moves at a pull: a third of the width of the track. A real blade moves
// about a tenth, which is 2 px on a screen, and nobody would see it.
export const BLADE_LENGTH = 115;
const BLADE_THROW = 19;
const BLADE_TURN = (Math.atan(BLADE_THROW / BLADE_LENGTH) * 180) / Math.PI;

// The turn of a blade, as a CSS transform around its heel. share: from 0, set for the main track, to
// 1, set for the lower track.
export function getBladeTurn({ closesFor }, share) {
  const closedShare = closesFor === "bottom" ? 1 : 0;
  return `rotate(${BLADE_TURN * (share - closedShare)}deg)`;
}
