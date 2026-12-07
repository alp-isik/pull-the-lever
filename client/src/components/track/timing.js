// When the train and the switch move, in seconds. The results on the Play page wait for it too.
import { FIRST_PERSON_X, ROUTE_END_X, START_X } from "./constants.js";

// Where each route reaches its last straight part, the one with the people on it, and how far the
// trolley has driven by then. The bottom track's curve is 148 long (measured with getTotalLength()).
const STRAIGHT_PART = {
  top: { startX: START_X, distanceBefore: 0 },
  bottom: { startX: 270, distanceBefore: 170 - START_X + 148 },
};

// The train drives at one steady speed, in drawing units per second.
const TROLLEY_SPEED = 400;
// From the trolley's center to its front.
const TROLLEY_HALF_LENGTH = 23;

// When the player pulls the lever, the train waits this long, until the switch has moved.
const SWITCH_SECONDS = 0.35;

function prefersReducedMotion() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return true;
  }
  return false;
}

// How long the lever and the switch take to move, in seconds.
export function getSwitchSeconds() {
  if (prefersReducedMotion()) {
    return 0.01;
  }
  return SWITCH_SECONDS;
}

// How long the train waits before it sets off, in seconds. On the bottom side the lever is
// pulled first, so the train waits for the switch.
export function getStartDelaySeconds(side) {
  if (side === "bottom" && !prefersReducedMotion()) {
    return SWITCH_SECONDS;
  }
  return 0;
}

// How long one car drives on this side, in seconds, without the wait at the start.
// A car further back has a longer route, so it needs that much longer at the same speed.
export function getDriveSeconds(side, backOffset) {
  if (prefersReducedMotion()) {
    return 0.01;
  }
  const { startX, distanceBefore } = STRAIGHT_PART[side];
  return (backOffset + distanceBefore + ROUTE_END_X - startX) / TROLLEY_SPEED;
}

// How long until the front of the trolley reaches a person at x, in seconds.
export function getSecondsUntilHit(side, x) {
  if (prefersReducedMotion()) {
    return 0;
  }
  const { startX, distanceBefore } = STRAIGHT_PART[side];
  const driveDistance = distanceBefore + x - TROLLEY_HALF_LENGTH - startX;
  return getStartDelaySeconds(side) + driveDistance / TROLLEY_SPEED;
}

// How long the vote results wait before they show, in seconds: until the trolley reaches the
// first person, on the side where that takes longer. PlayPage passes it to index.css.
export function getResultsDelaySeconds() {
  return Math.max(
    getSecondsUntilHit("top", FIRST_PERSON_X),
    getSecondsUntilHit("bottom", FIRST_PERSON_X),
  );
}
