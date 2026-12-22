// The tram's pose at each point of its drive, and how far it drives until its front touches something.
// The tram turns toward the viewer as it takes the curve down, but there are only 4 pictures of it
// (tramViews.js). So one of them shows, and it turns and moves a little to lie on the rails.
import { getPointAt } from "../geometry.js";
import { EDGE_STEP, HIDDEN } from "../pictures/sprites.js";
import { STAGINGS } from "../stagings.js";
import { getFrontOutline, getFrontReach, TRAM_VIEWS } from "./tramViews.js";

// How far apart the first and the last wheel are on the track. On a curve both stay on the rails, so
// the tram turns as the line between them.
const WHEEL_BASE = 240;
// The wheels that the player sees run on the near rail, this far from the rails' middle line.
const NEAR_RAIL = 22;

const FRONT_REACHES = TRAM_VIEWS.map(getFrontReach);
const FRONT_OUTLINES = TRAM_VIEWS.map(getFrontOutline);

// The pose of the tram on a route (stagings.js), distance from its start: x, y, and for each view if it shows
// (opacity), how far it turns (tilt, in degrees), so its wheels lie along the near rail, and how far
// it moves along the rail (shift), so the front does not jump when the next view takes its place.
export function getTramPose(route, distance) {
  const { x, y, angle } = getWheelLine(route, distance);
  const position = getViewPosition(angle);
  const shownIndex = Math.round(position);
  const reach = getReachAt(position);
  return {
    x,
    y,
    views: TRAM_VIEWS.map((view, index) => ({
      opacity: index === shownIndex ? 1 : HIDDEN,
      tilt: angle - view.slope,
      shift: reach - FRONT_REACHES[index],
    })),
  };
}

// The line under the wheels on the near rail: its middle, and its angle in degrees.
function getWheelLine(route, distance) {
  const front = getPointAt(route, distance + WHEEL_BASE / 2);
  const back = getPointAt(route, distance - WHEEL_BASE / 2);
  const direction = Math.atan2(front.y - back.y, front.x - back.x);
  // From the middle line of the rails straight to the near one.
  return {
    x: (front.x + back.x) / 2 - Math.sin(direction) * NEAR_RAIL,
    y: (front.y + back.y) / 2 + Math.cos(direction) * NEAR_RAIL,
    angle: (direction * 180) / Math.PI,
  };
}

// Where an angle lies between the slopes of the views: 0 is the first view, and 1.5 is halfway between the
// second and the third.
function getViewPosition(angle) {
  const next = TRAM_VIEWS.findIndex((view) => view.slope >= angle);
  if (next === 0) {
    return 0;
  }
  if (next === -1) {
    return TRAM_VIEWS.length - 1;
  }
  const slopeBefore = TRAM_VIEWS[next - 1].slope;
  const slopeNext = TRAM_VIEWS[next].slope;
  return next - 1 + (angle - slopeBefore) / (slopeNext - slopeBefore);
}

// How far the front is from the anchor at a position between the views. It goes evenly from the reach of one
// view to that of the next, and every view moves to it (shift): so the front is in one place for all of them.
function getReachAt(position) {
  const before = Math.floor(position);
  const reachBefore = FRONT_REACHES[before];
  const reachNext = FRONT_REACHES[Math.ceil(position)];
  return reachBefore + (reachNext - reachBefore) * (position - before);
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

// How far the tram drives along a route until its front touches something. edge: the outline of the
// side where the tram comes from, as points in the scene (lineup.js).
export function getTouchDistance(route, edge) {
  return findDistance(route, (pose) => {
    const front = getFront(pose);
    return edge.some((point) => front.some((frontPoint) => hasReached(frontPoint, point)));
  });
}

// How far the tram drives along a route until its own middle is at x.
export function getDistanceToX(route, x) {
  return findDistance(route, (pose) => pose.x >= x);
}

// The painted front of the tram in a pose, as points in the scene: the outline of the view that shows,
// turned around its anchor and moved like its picture (getViewStyle).
function getFront(pose) {
  const index = getShownView(pose);
  const { tilt, shift } = pose.views[index];
  const angle = (tilt * Math.PI) / 180;
  return FRONT_OUTLINES[index].map(({ x, y }) => ({
    x: pose.x + shift + x * Math.cos(angle) - y * Math.sin(angle),
    y: pose.y + x * Math.sin(angle) + y * Math.cos(angle),
  }));
}

// Outlines have one point for each EDGE_STEP of height, so two points this close are at the same height.
function hasReached(frontPoint, point) {
  return Math.abs(point.y - frontPoint.y) <= EDGE_STEP / 2 && point.x <= frontPoint.x;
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
