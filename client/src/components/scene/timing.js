// When the tram and the lever move, in seconds. The results on the Play page wait for it too.
import { DOLL_XS, getHitDistance, ROUTES } from "./geometry.js";

// The tram speeds up to its top speed, drives on, and brakes to stop at the end of its track.
// In scene units per second, and per second each second.
const TOP_SPEED = 900;
const SPEED_UP = 1800;
const SLOW_DOWN = 1800;

// When the player pulls the lever, the tram waits this long, until the lever has snapped over.
const SWITCH_SECONDS = 0.45;

// Made once: the timing functions run many times in each render. matches follows a change of the
// setting.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export function prefersReducedMotion() {
  if (reducedMotion.matches) {
    return true;
  }
  return false;
}

// The parts of a drive on one side: how long the tram speeds up, drives at top speed and brakes,
// and how far it gets in the first two parts.
function getDriveParts(side) {
  const speedUpSeconds = TOP_SPEED / SPEED_UP;
  const brakeSeconds = TOP_SPEED / SLOW_DOWN;
  const speedUpDistance = (TOP_SPEED * speedUpSeconds) / 2;
  const brakeDistance = (TOP_SPEED * brakeSeconds) / 2;
  const cruiseDistance = ROUTES[side].length - speedUpDistance - brakeDistance;
  return {
    speedUpSeconds,
    speedUpDistance,
    cruiseSeconds: cruiseDistance / TOP_SPEED,
    cruiseDistance,
    brakeSeconds,
  };
}

// How long the lever takes to snap over, in seconds.
export function getSwitchSeconds() {
  if (prefersReducedMotion()) {
    return 0.01;
  }
  return SWITCH_SECONDS;
}

// How long the tram waits before it sets off, in seconds. On the bottom side the lever is
// pulled first, so the tram waits for it.
export function getStartDelaySeconds(side) {
  if (side === "bottom" && !prefersReducedMotion()) {
    return SWITCH_SECONDS;
  }
  return 0;
}

// How long the tram drives on this side, in seconds, without the wait at the start.
export function getDriveSeconds(side) {
  const { speedUpSeconds, cruiseSeconds, brakeSeconds } = getDriveParts(side);
  return speedUpSeconds + cruiseSeconds + brakeSeconds;
}

// How far the tram has driven on this side, seconds after it set off.
export function getDistanceAt(side, seconds) {
  const parts = getDriveParts(side);
  if (seconds <= parts.speedUpSeconds) {
    return (SPEED_UP * seconds * seconds) / 2;
  }
  const cruiseEnd = parts.speedUpSeconds + parts.cruiseSeconds;
  if (seconds <= cruiseEnd) {
    return parts.speedUpDistance + TOP_SPEED * (seconds - parts.speedUpSeconds);
  }
  const braking = Math.min(seconds - cruiseEnd, parts.brakeSeconds);
  const distance =
    parts.speedUpDistance +
    parts.cruiseDistance +
    TOP_SPEED * braking -
    (SLOW_DOWN * braking * braking) / 2;
  return distance;
}

// How many seconds after it set off the tram has driven distance on this side.
function getSecondsAtDistance(side, distance) {
  const parts = getDriveParts(side);
  if (distance <= parts.speedUpDistance) {
    return Math.sqrt((2 * distance) / SPEED_UP);
  }
  const brakeStart = parts.speedUpDistance + parts.cruiseDistance;
  if (distance <= brakeStart) {
    return parts.speedUpSeconds + (distance - parts.speedUpDistance) / TOP_SPEED;
  }
  // While it brakes: distance = brakeStart + v·t − a·t²/2, solved for t.
  const braked = Math.min(distance - brakeStart, (TOP_SPEED * parts.brakeSeconds) / 2);
  const brakeTime =
    (TOP_SPEED - Math.sqrt(TOP_SPEED * TOP_SPEED - 2 * SLOW_DOWN * braked)) / SLOW_DOWN;
  return parts.speedUpSeconds + parts.cruiseSeconds + brakeTime;
}

// How long until the front of the tram reaches a doll at x, in seconds, from the vote.
export function getSecondsUntilHit(side, x) {
  if (prefersReducedMotion()) {
    return 0;
  }
  return getStartDelaySeconds(side) + getSecondsAtDistance(side, getHitDistance(side, x));
}

// How long the vote results wait before they show, in seconds: until the tram reaches the
// first doll, on the side where that takes longer. PlayPage passes it to index.css for the bars,
// and waits for it before it shows the results.
export function getResultsDelaySeconds() {
  return Math.max(getSecondsUntilHit("top", DOLL_XS[0]), getSecondsUntilHit("bottom", DOLL_XS[0]));
}
