// Where things are in the painted scene. All numbers are scene units: one unit is one pixel of a
// painted panorama tile (2172 x 724). The tiles join side by side into one long track, and each
// dilemma has its own tile: the tram waits before its switch, and "Next dilemma" drives it on to
// the next tile. Every tile has the same track layout: a main track straight across, and a loop
// that leaves it at a switch, runs below it and joins it again. scripts/cut-sprites.js draws the
// rails from these lines, so the rails and the routes always match.
// Plain JavaScript without React, so scripts/cut-sprites.js can import it.

export const TILE_WIDTH = 2172;
export const SCENE_HEIGHT = 724;
// The scene draws 3 tiles: the one before (where the tram comes from), this dilemma's tile, and
// the next one (where it drives on to). x is 0 at this dilemma's tile.
export const STAGE = { left: -TILE_WIDTH, width: 3 * TILE_WIDTH };

// The middle line of each track's rails, traced from the painted tracks the rails cover.
const MAIN_Y = 315;
const LOOP_Y = 485;
// The S-curve down from the switch, and the S-curve back up to the main track, as cubic Bézier
// curves (start, two control points, end).
const SWITCH_CURVE = [
  [680, MAIN_Y],
  [790, MAIN_Y],
  [860, LOOP_Y],
  [1000, LOOP_Y],
];
const MERGE_CURVE = [
  [1540, LOOP_Y],
  [1680, LOOP_Y],
  [1740, MAIN_Y],
  [1850, MAIN_Y],
];

// The wheels and the dolls' feet touch the track this far below the rails' middle line.
const FEET_BELOW_RAILS = 7;

// The tram waits here, before the switch, and stops here after the dolls on either track.
export const WAIT_X = 450;
const STOP_X = 1900;

// The dolls stand here on each track, the first one on the left. A track has 1 to 5 dolls.
export const DOLL_XS = [1030, 1120, 1210, 1300, 1390];
// Where a doll the tram hits lands, from its spot: forward, and off the track onto the grass
// behind it, so the dolls on the other track stay clear.
export const LANDING = { top: { dx: 150, dy: -64 }, bottom: { dx: 140, dy: -78 } };

// The player stands at the lever on the grass below the main track, left of the switch.
// x, y: the middle of the player's base.
export const PLAYER = { x: 540, y: 578 };

// From the tram's middle to its front bumper, and how close the front gets to a doll's middle
// when it hits.
const TRAM_FRONT = 112;
const HIT_REACH = 22;

// The camera: the scene unit in the middle of the scene's window. It waits where the tram, the
// lever and the dolls on both tracks are in view, and moves on a little during the drive, so a
// narrow window (a phone) still shows the dolls the tram hits.
export const CAMERA_WAIT_X = 940;
export const CAMERA_AFTER_X = 1330;

// Points along a cubic Bézier curve from its four points, without the first one.
function sampleCurve([p0, p1, p2, p3], steps) {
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

// The middle lines of the rails in one tile: the main track runs across the whole tile, and the
// loop runs from the switch to where it joins the main track again.
export const RAIL_LINES = {
  main: [
    [0, MAIN_Y],
    [TILE_WIDTH, MAIN_Y],
  ],
  loop: [
    SWITCH_CURVE[0],
    ...sampleCurve(SWITCH_CURVE, 60),
    MERGE_CURVE[0],
    ...sampleCurve(MERGE_CURVE, 60),
  ],
};

// A route with the distance from its start to each point, so a point can be found by distance.
function makeRoute(points) {
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    const [x0, y0] = points[index - 1];
    const [x1, y1] = points[index];
    distances.push(distances[index - 1] + Math.hypot(x1 - x0, y1 - y0));
  }
  return { points, distances, length: distances.at(-1) };
}

function toFeet(points) {
  return points.map(([x, y]) => [x, y + FEET_BELOW_RAILS]);
}

// The tram's routes: "top" and "bottom" from the wait to the stop after the vote, and "on" from
// the stop to the wait in the next tile, in the coordinates of the tile it starts in.
export const ROUTES = {
  top: makeRoute(
    toFeet([
      [WAIT_X, MAIN_Y],
      [STOP_X, MAIN_Y],
    ]),
  ),
  bottom: makeRoute(toFeet([[WAIT_X, MAIN_Y], ...RAIL_LINES.loop, [STOP_X, MAIN_Y]])),
  on: makeRoute(
    toFeet([
      [STOP_X, MAIN_Y],
      [TILE_WIDTH + WAIT_X, MAIN_Y],
    ]),
  ),
};

// The point at distance along a route, and the direction there in degrees (0 is right, positive
// is down).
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
    angle: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI,
  };
}

// How far the tram drives along a route until its front hits a doll at x.
export function getHitDistance(side, x) {
  const { points, distances, length } = ROUTES[side];
  const middleX = x - HIT_REACH - TRAM_FRONT;
  // On every route x only grows along the way, so the first part that reaches middleX holds it.
  for (let index = 1; index < points.length; index++) {
    const [x0] = points[index - 1];
    const [x1] = points[index];
    if (x1 >= middleX) {
      const share = x1 === x0 ? 0 : (middleX - x0) / (x1 - x0);
      return distances[index - 1] + (distances[index] - distances[index - 1]) * share;
    }
  }
  return length;
}

export function getTrackY(side) {
  if (side === "top") {
    return MAIN_Y + FEET_BELOW_RAILS;
  }
  return LOOP_Y + FEET_BELOW_RAILS;
}
