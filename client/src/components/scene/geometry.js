// Where things are in the painted scene. All numbers are scene units: one unit is one pixel of the
// painted backdrop (2172 x 724). The tracks and the wires were traced from the backdrop by eye.

export const SCENE_WIDTH = 2172;
export const SCENE_HEIGHT = 724;

// The y where the wheels and the dolls' feet touch each track.
const TRACK_Y = { top: 322, bottom: 552 };

// The tram waits here, before the switch, and stops at the end of its track.
export const START_X = 560;
const END_X = { top: 1790, bottom: 1900 };

// The dolls stand here on each track, the first one on the left. A track has 1 to 5 dolls.
export const DOLL_XS = [1330, 1435, 1540, 1645, 1750];
// Where a doll the tram hits lands, from its spot: forward, and off the track onto the grass
// behind it, so the dolls on the other track stay clear.
export const LANDING = { top: { dx: 150, dy: -64 }, bottom: { dx: 140, dy: -78 } };
export const LANDING_TURNS = [96, 84, 104, 90, 110];

// From the tram's middle to its front bumper, and how close the front gets to a doll's middle
// when it hits.
export const TRAM_FRONT = 112;
const HIT_REACH = 22;

// The tram's route on each side, as points from the start to the end. The bottom route takes
// the switch: a straight part, one Bézier curve down to the bottom track, then straight on.
const SWITCH_X = 790;
const BEND = [
  [SWITCH_X, TRACK_Y.top],
  [925, TRACK_Y.top],
  [990, TRACK_Y.bottom],
  [1220, TRACK_Y.bottom],
];

// The painted wires in the backdrop, as points along them. The wire over the bend is drawn by the
// scene (tram-pose.js): the painted one hung too low for the pantograph.
export const TOP_WIRE = [
  [175, 125],
  [250, 134.5],
  [350, 139],
  [450, 139.5],
  [550, 136.5],
  [650, 131.5],
  [725, 128.5],
  [800, 135.5],
  [900, 139.5],
  [1000, 139],
  [1100, 135.5],
  [1200, 130.5],
  [1250, 129],
  [1300, 132.5],
  [1400, 136.5],
  [1500, 137],
  [1600, 137],
  [1700, 136.5],
  [1800, 133],
  [1905, 127],
];
export const BOTTOM_WIRE = [
  [1185, 409],
  [1250, 413],
  [1400, 413.5],
  [1600, 413.5],
  [1750, 412.5],
  [1880, 409],
];
// The pantograph's top touches the wire this far below the wire's middle line.
export const WIRE_HALF_THICKNESS = 1.5;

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

export const ROUTES = {
  top: makeRoute([
    [START_X, TRACK_Y.top],
    [END_X.top, TRACK_Y.top],
  ]),
  bottom: makeRoute([
    [START_X, TRACK_Y.top],
    BEND[0],
    ...sampleCurve(BEND, 60),
    [END_X.bottom, TRACK_Y.bottom],
  ]),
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
  // On both routes x only grows along the way, so the first part that reaches middleX holds it.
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
  return TRACK_Y[side];
}

// The y of a wire's middle line at x, from its points. Outside the points, the end point's y.
export function getLineY(points, x) {
  if (x <= points[0][0]) {
    return points[0][1];
  }
  const after = points.findIndex(([pointX]) => pointX >= x);
  if (after === -1) {
    return points.at(-1)[1];
  }
  const [x0, y0] = points[after - 1];
  const [x1, y1] = points[after];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

// The routes and the painted wires as lines, for the ?debug view.
export const DEBUG_LINES = [ROUTES.top.points, ROUTES.bottom.points, TOP_WIRE, BOTTOM_WIRE];
