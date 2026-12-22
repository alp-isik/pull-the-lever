// The tram's pose at each point of its drive: where it is, which painted view shows (the tram
// turns toward the viewer as it takes the curve down), and how far each view turns to fit the rails.
import { getPointAt, SPRITE_MARGIN } from "../geometry.js";
import { EDGE_STEP, getEdge, getSprite, HIDDEN, TRAM_VIEW_NAMES } from "../pictures/sprites.js";
import { STAGINGS } from "../stagings.js";
import { TRAMS } from "./trams.js";

// The 4 painted views, from the side to turned about 45 degrees toward the viewer. They are the same
// for the tram of every city. All places and sizes are shares of the image's width and height.
// slope: the angle of the line under the wheels in the picture, in degrees (the camera looks from
// above, so a 45 degree turn looks like 25). anchor: the middle of that line, which sits on the track.
// windows: the 6 side windows from the front to the back, each as [x, y, width, height, drop]: its
// top left corner, its size, and how much lower its right side is.
export const TRAM_VIEWS = [
  {
    name: TRAM_VIEW_NAMES[0],
    slope: 0,
    anchor: [0.5, 0.985],
    windows: [
      [0.755, 0.31, 0.092, 0.227, 0],
      [0.649, 0.31, 0.092, 0.227, 0],
      [0.547, 0.31, 0.088, 0.227, 0],
      [0.358, 0.31, 0.088, 0.227, 0],
      [0.252, 0.31, 0.09, 0.227, 0],
      [0.151, 0.31, 0.088, 0.227, 0],
    ],
  },
  {
    name: TRAM_VIEW_NAMES[1],
    slope: 8,
    anchor: [0.411, 0.901],
    windows: [
      [0.616, 0.342, 0.087, 0.21, 0.017],
      [0.518, 0.321, 0.084, 0.208, 0.021],
      [0.427, 0.311, 0.078, 0.2, 0.013],
      [0.267, 0.29, 0.073, 0.191, 0.013],
      [0.184, 0.273, 0.071, 0.191, 0.013],
      [0.107, 0.261, 0.067, 0.187, 0.013],
    ],
  },
  {
    name: TRAM_VIEW_NAMES[2],
    slope: 16,
    anchor: [0.375, 0.855],
    windows: [
      [0.553, 0.368, 0.085, 0.195, 0.03],
      [0.459, 0.338, 0.08, 0.19, 0.026],
      [0.374, 0.312, 0.073, 0.186, 0.026],
      [0.226, 0.273, 0.068, 0.173, 0.023],
      [0.153, 0.25, 0.064, 0.171, 0.019],
      [0.087, 0.227, 0.059, 0.165, 0.023],
    ],
  },
  {
    name: TRAM_VIEW_NAMES[3],
    slope: 25,
    anchor: [0.338, 0.812],
    windows: [
      [0.485, 0.39, 0.079, 0.179, 0.04],
      [0.401, 0.349, 0.074, 0.171, 0.037],
      [0.325, 0.312, 0.067, 0.166, 0.033],
      [0.195, 0.254, 0.057, 0.154, 0.03],
      [0.135, 0.231, 0.052, 0.15, 0.024],
      [0.076, 0.199, 0.052, 0.146, 0.024],
    ],
  },
];
// How far apart the first and the last wheel are on the track. On a curve both stay on the rails, so
// the tram turns as the line between them.
const WHEEL_BASE = 240;
// The wheels that the player sees run on the near rail, this far from the rails' middle line.
const NEAR_RAIL = 22;

// The tram of every city has the same shape, so any of them gives the sizes.
function getViewSprite(view) {
  return `tram/${TRAMS[0]}/${view.name}`;
}

// Where a view's image is, in scene units from the anchor.
export function getViewLayout(view) {
  const { width, height } = getSprite(getViewSprite(view));
  return {
    imageX: -view.anchor[0] * width,
    imageY: -view.anchor[1] * height,
    imageWidth: width,
    imageHeight: height,
  };
}

// The middle (x, y) and the size of each window of a view, in scene units from the anchor.
export function getViewWindows(view) {
  const { imageX, imageY, imageWidth, imageHeight } = getViewLayout(view);
  return view.windows.map((shares) => {
    const [x, width] = [shares[0], shares[2]].map((share) => share * imageWidth);
    const [y, height, drop] = [shares[1], shares[3], shares[4]].map((share) => share * imageHeight);
    return { x: imageX + x + width / 2, y: imageY + y + (height + drop) / 2, width, height, drop };
  });
}

// Which view fits a direction: a position from 0 (the first view) to 3 (the last), between the
// two views whose slopes are around it.
function getViewPosition(angle) {
  const last = TRAM_VIEWS.length - 1;
  if (angle <= TRAM_VIEWS[0].slope) {
    return 0;
  }
  if (angle >= TRAM_VIEWS[last].slope) {
    return last;
  }
  const after = TRAM_VIEWS.findIndex((view) => view.slope >= angle);
  const before = TRAM_VIEWS[after - 1].slope;
  return after - 1 + (angle - before) / (TRAM_VIEWS[after].slope - before);
}

// How far the painted front of a view is from the anchor.
function getFrontReach(view) {
  const { imageX, imageWidth } = getViewLayout(view);
  return imageX + imageWidth - SPRITE_MARGIN;
}

// The pose of the tram on a route (stagings.js), distance from its start: x, y, and for each view if it shows
// (opacity), how far it turns (tilt, in degrees), so its wheels lie along the near rail, and how far
// it moves along the rail (shift), so the front does not jump when the next view takes its place.
export function getTramPose(route, distance) {
  const front = getPointAt(route, distance + WHEEL_BASE / 2);
  const back = getPointAt(route, distance - WHEEL_BASE / 2);
  const direction = Math.atan2(front.y - back.y, front.x - back.x);
  const x = (front.x + back.x) / 2 - Math.sin(direction) * NEAR_RAIL;
  const y = (front.y + back.y) / 2 + Math.cos(direction) * NEAR_RAIL;
  const angle = (direction * 180) / Math.PI;
  const position = getViewPosition(angle);
  const below = Math.floor(position);
  const above = Math.min(below + 1, TRAM_VIEWS.length - 1);
  const reachBelow = getFrontReach(TRAM_VIEWS[below]);
  const reachAbove = getFrontReach(TRAM_VIEWS[above]);
  const reach = reachBelow + (reachAbove - reachBelow) * (position - below);
  return {
    x,
    y,
    views: TRAM_VIEWS.map((view, index) => ({
      opacity: index === Math.round(position) ? 1 : HIDDEN,
      tilt: angle - view.slope,
      shift: reach - getFrontReach(view),
    })),
  };
}

// The waiting tram. It waits in the same place in every staging.
export const WAITING_POSE = getTramPose(STAGINGS.wide.routes.top, 0);

// turn: how far the whole tram turns in the air, in degrees.
export function getTramTransform({ x, y, turn = 0 }) {
  return `translate(${x}px, ${y}px) rotate(${turn}deg)`;
}

// The style of one painted view in a pose, also as a keyframe.
export function getViewStyle({ opacity, tilt, shift }) {
  return { opacity, transform: `translateX(${shift}px) rotate(${tilt}deg)` };
}

// Which of the painted views shows in a pose.
export function getShownView({ views }) {
  return views.findIndex(({ opacity }) => opacity === 1);
}

// The painted front of each view, as points from its anchor.
const FRONTS = TRAM_VIEWS.map((view) => {
  const { imageX, imageY } = getViewLayout(view);
  return getEdge(getViewSprite(view)).map(({ x, y }) => ({ x: imageX + x, y: imageY + y }));
});

// The painted front of the tram in a pose, as points in the scene: the edge of the view that shows,
// turned and moved like its picture (drive.js: getViewStyle).
function getFront(pose) {
  const index = getShownView(pose);
  const { tilt, shift } = pose.views[index];
  const angle = (tilt * Math.PI) / 180;
  return FRONTS[index].map(({ x, y }) => ({
    x: pose.x + shift + x * Math.cos(angle) - y * Math.sin(angle),
    y: pose.y + x * Math.sin(angle) + y * Math.cos(angle),
  }));
}

// How far the tram drives along a route until its front touches something. edge: the outline of the
// side where the tram comes from, as points in the scene (lineup.js).
export function getTouchDistance(route, edge) {
  return findDistance(route, (pose) =>
    getFront(pose).some((front) =>
      edge.some((point) => Math.abs(point.y - front.y) <= EDGE_STEP / 2 && point.x <= front.x),
    ),
  );
}

// How far the tram drives along a route until its own middle is at x.
export function getDistanceToX(route, x) {
  return findDistance(route, (pose) => pose.x >= x);
}

// The first distance on a route where the pose passes the check. The tram only moves forward, so
// each step halves the part of the route that holds it.
function findDistance(route, hasArrived) {
  let before = 0;
  let after = route.length;
  while (after - before > 0.5) {
    const middle = (before + after) / 2;
    if (hasArrived(getTramPose(route, middle))) {
      after = middle;
    } else {
      before = middle;
    }
  }
  return after;
}
