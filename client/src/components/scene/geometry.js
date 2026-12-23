// Where things are in the painted scene. All numbers are scene units: one unit is one pixel of a
// painted panorama tile (2172 x 724). Each dilemma has its own tile, and the tiles join side by
// side: the tram waits before the tile's turnout, and "Next dilemma" drives it on to the next tile.
// Every tile has the same tracks: a main track straight across, and a lower track that leaves it
// at the turnout and runs on straight below it.
// The tracks are a staircase: the tram never backs up. After a pull, the lower track runs on as
// the main track of the next tile, one step lower, so each pull takes the scene one step down.
// The track the tram did not take ends at a buffer stop.
// The ground layer moves down with these steps. The far layer (the backdrop) does not: it stays far
// away, and the ground slides under it (scene.css).
// What differs between a phone and a wider screen, such as the place of the player, is in stagings.js.
// Plain JavaScript without React, so scripts/art/cut-sprites.js can import it.

export const TILE_WIDTH = 2172;
export const SCENE_HEIGHT = 724;
// The stage has room for 3 tiles: the one before this dilemma's tile (the tram comes from it),
// this dilemma's tile, and the next one (where it drives on to). x is 0 at this dilemma's tile.
export const STAGE = { left: -TILE_WIDTH, width: 3 * TILE_WIDTH };

// The middle line of each track's rails, and how far the lower track lies below the main track.
export const MAIN_Y = 315;
export const STEP = 170;
const LOWER_Y = MAIN_Y + STEP;

// The painted sleepers: whole sleepers across one tile, so the tracks of two tiles join without
// a jump. Every straight track is one repeated image of 3 sleepers (tracks/straight.webp), from x 0.
const SLEEPER_STEP = TILE_WIDTH / 36;
export const TRACK_PIECE_WIDTH = 3 * SLEEPER_STEP;
// The grass along the straight tracks is one picture as wide as a tile, so its clumps never repeat in
// sight (scripts/art/paint/grass-blades.js).
export const TRACK_GRASS_PIECES = TILE_WIDTH / TRACK_PIECE_WIDTH;
// The soft shade on the grass around the gravel reaches this far past the picture of a track part, above and
// below it, and past the buffer stop. It lies under the tracks (scripts/art/paint/ground.js).
export const SHADE_ROOM = 48;
// The grass of the ground is three pictures on top of each other, each of which repeats: a soft light over the
// whole stage, waves of sun and shade, and the blades (scripts/art/paint/ground.js). These are their sizes
// (scene.css copies them). A width goes a whole number of times into 3 tiles, so the panorama loops.
export const GROUND_SIZES = {
  light: { width: STAGE.width, height: 5 * STEP },
  waves: { width: TILE_WIDTH, height: 4 * STEP },
  blades: { width: TILE_WIDTH / 3, height: 2 * STEP },
};
// The painted turnout lies between these two gaps between sleepers, so the straight tracks join
// it without a jump.
export const TURNOUT = { left: 10 * SLEEPER_STEP, right: 21 * SLEEPER_STEP };
// The track the tram did not take ends here, at a buffer stop. Before the vote it runs on out of
// sight, so the buffer stop can wait until the tram has picked its track. In the next question it is out of sight
// again, on the left (client/test/ride-on.test.js).
export const TRACK_END_X = 32 * SLEEPER_STEP;
// In a round with no tile before it, the window shows a little more than this tile: 60 units on a
// wide, low screen. There the main track starts this much earlier.
export const EARLY_TRACK_START_X = -2 * TRACK_PIECE_WIDTH;
// The pictures of the far layer fade out from the first row to the second (cut-backdrops.js cuts
// them so). On the stage they lie FAR_LIFT higher.
export const HORIZON = [240, 272];
// The far layer lies this much higher on the stage than the ground, so a band of grass lies between
// the city and the main track, where a doll or a thing thrown off the main track lands. Its fade then
// ends at row 186, and the ground layer fades in under it from 124 to 154 (scene.css copies these rows).
export const FAR_LIFT = 86;
// A border splits the city from that band of grass: a quay along water, a wall on land
// (scripts/art/backdrops/cut-borders.js). Its foot stands on this row of the far layer, just under the rows where
// the land fades out, and its picture fills BORDER_ROWS (scene.css copies them).
export const BORDER_FOOT = 282;
export const BORDER_ROWS = [244, 288];

// A straight track goes this far under the turnout, or a thin line of grass shows where they meet.
const TURNOUT_OVERLAP = 2;

// The tracks of one tile, each as its rails' middle line from x to x, without the turnout.
// endSide: the track the tram took, which runs on to the next tile, or null before the vote, when
// both run on out of sight. startX: where the main track starts.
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

// Where the lower track leaves the main track (the blade tips of the painted turnout), and its
// curve down to the lower track as a cubic Bézier curve (start, two control points, end), fitted
// to the middle of the painted rails.
const BRANCH_X = TURNOUT.left + 89;
const BRANCH_CURVE = [
  [BRANCH_X, MAIN_Y],
  [BRANCH_X + 195, MAIN_Y],
  [BRANCH_X + 195, LOWER_Y],
  [BRANCH_X + 355, LOWER_Y],
];

// A thing on a track touches it this far below the rails' middle line.
const BASE_BELOW_RAILS = 14;
// The people lie on their back across the rails: the head at the far rail, most of the body between the
// rails, and the legs over the near rail. The soles are this far below the rails' middle line.
const SOLES_BELOW_RAILS = 37.5;

// The tram waits here, before the turnout. Where it stops after a vote: stagings.js.
export const WAIT_X = 470;

// The dolls lie on each track in a row around the same middle, so a smaller group lies under
// the middle of a bigger one. A track has 1 to 5 dolls.
export const DOLL_MIDDLE_X = 1210;
const DOLL_GAP = 83;

export function getDollX(count, index) {
  return DOLL_MIDDLE_X + (index - (count - 1) / 2) * DOLL_GAP;
}

// How high a hit doll flies above the straight way to its spot. Off the main track it flies up onto
// the band of grass, so a lower arc lifts it only a little over its spot before it drops there.
export const FLIGHT_HEIGHT = { top: 50, bottom: 90 };

// For the label "You" the player stands with the lever on the lower track: the player's body on
// the middle of the row, at the near rail, so the tram passes behind the lever.
export const PLAYER_ON_TRACK = { x: DOLL_MIDDLE_X + 45, y: 512 };
// The middle of the lever's base, from the middle of the base of the player with the lever.
export const LEVER_OFFSET_X = 25;
// The grass blades in front of the player with the lever hide his shoes and the bottom of the lever's box. While he is
// away, only the part in front of the box is there. Both as a CSS clip-path.
export const WHOLE_GRASS = "inset(0)";
export const LEVER_GRASS = "inset(0 0 0 36%)";

// The cut keeps a margin of about this much around each sprite.
export const SPRITE_MARGIN = 2;

// After the drive, a wide window that shows at least this many units shows everything from the player
// to the buffer stop, with the camera in the middle of them (scene.css copies the width).
export const WHOLE_ROUND = { middleX: 1320, width: 1790 };
// A narrower one shows nothing of the player then, never a half one: it starts here at the
// earliest, right of the lever.
export const PLAYER_END_X = 650;

// The derailed tram: it leaves the rails on the turnout's curve, flies straight on over the lower
// track, lands on the grass in front of it and slides on to its rest. So the lower track stays free
// for the next tram. land, rest: the middle of the tram's base.
export const DERAIL = {
  leaveX: 850,
  land: { x: 1005, y: 570 },
  rest: { x: 1090, y: 630 },
};

// A passenger in a window of the tram is this big next to a doll on a track. On the way out it
// grows to the full size.
export const PASSENGER_SCALE = 0.6;

export function getPassengerExit() {
  return { x: DERAIL.land.x + 60, y: DERAIL.land.y };
}

// Points along a cubic Bézier curve from its four points, without the first one.
export function sampleCurve([p0, p1, p2, p3], steps) {
  const points = [];
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    const k = 1 - t;
    const mix = (axis) =>
      k * k * k * p0[axis] +
      3 * k * k * t * p1[axis] +
      3 * k * t * t * p2[axis] +
      t * t * t * p3[axis];
    points.push([mix(0), mix(1)]);
  }
  return points;
}

// A route of the tram with the distance from its start to each point, so a point can be found by distance.
// topSpeed: how fast the tram drives there, in units per second. power: how fast it speeds up and brakes, in units per
// second each second. The routes: stagings.js.
const POWER = 1800;

export function makeRoute(points, topSpeed, power = POWER) {
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    const [x0, y0] = points[index - 1];
    const [x1, y1] = points[index];
    distances.push(distances[index - 1] + Math.hypot(x1 - x0, y1 - y0));
  }
  return { points, distances, length: distances.at(-1), topSpeed, power };
}

// The way from the main track down to the lower one.
export const BRANCH_POINTS = [[BRANCH_X, MAIN_Y], ...sampleCurve(BRANCH_CURVE, 60)];

// The two switch blades of the turnout: the thin rails at its start, cut out of the painted turnout
// (scripts/art/cut/turnout-blades.js). Each one turns on its heel, the end where it joins the fixed
// rails. The curved blade leads to the lower track: it lies against the main track's far rail when
// the turnout is set for the lower track. The straight blade leads on along the main track: it lies
// against the near rail when the turnout is set for the main track. The other blade then stands
// away from its rail, with a gap. heel: the middle of the top of the blade at its heel.
const BLADE_HEEL_X = TURNOUT.left + 196.5;
export const BLADES = [
  { name: "tracks/blade-curved", heel: [BLADE_HEEL_X, MAIN_Y + 1], closesFor: "bottom" },
  { name: "tracks/blade-straight", heel: [BLADE_HEEL_X, MAIN_Y + 21], closesFor: "top" },
];
// How long a blade is, from its tip to its heel, and how far its tip moves at a pull. A real blade
// moves about a tenth of the width of the track: that is 2 px on a screen. These move a third of
// it, so a player sees the gap close on one side and open on the other.
export const BLADE_LENGTH = 115;
const BLADE_THROW = 19;
const BLADE_TURN = (Math.atan(BLADE_THROW / BLADE_LENGTH) * 180) / Math.PI;

// The turn of a blade, as a CSS transform around its heel. share: from 0, set for the main track, to
// 1, set for the lower track.
export function getBladeTurn({ closesFor }, share) {
  const closedShare = closesFor === "bottom" ? 1 : 0;
  return `rotate(${BLADE_TURN * (share - closedShare)}deg)`;
}

// The point at distance along a route. Before its start and past its end, the route goes straight on.
export function getPointAt(route, distance) {
  const { points, distances } = route;
  let index = 1;
  while (index < points.length - 1 && distances[index] < distance) {
    index++;
  }
  const [x0, y0] = points[index - 1];
  const [x1, y1] = points[index];
  const partLength = distances[index] - distances[index - 1];
  const share = partLength === 0 ? 0 : (distance - distances[index - 1]) / partLength;
  return {
    x: x0 + (x1 - x0) * share,
    y: y0 + (y1 - y0) * share,
  };
}

// The base of a thing on a track.
export function getBaseY(side) {
  return getTrackY(side) + BASE_BELOW_RAILS;
}

// The soles of the people on a track.
export function getSolesY(side) {
  return getTrackY(side) + SOLES_BELOW_RAILS;
}
