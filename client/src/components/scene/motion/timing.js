// When the tram and the lever move, in seconds. The results on the Play page wait for it too.
// A route is the name of one of ROUTES in geometry.js.
import { getItemEdge, getLineup } from "../cast/lineup.js";
import { DERAIL, ROUTES } from "../geometry.js";
import { getDistanceToX, getTouchDistance } from "../tram/tramPose.js";

// The tram speeds up to its top speed, drives on, and brakes to stop at the end of its route.
// In scene units per second, and per second each second.
const TOP_SPEED = 900;
// The next tram after a derailed one has a long way, so it drives faster.
const FRESH_TOP_SPEED = 1300;
const SPEED_UP = 1800;
const SLOW_DOWN = 1800;

// When the player pulls the lever, the tram waits this long, until the lever is over.
const SWITCH_SECONDS = 0.4;
// A derailed tram flies this long from the rails to the grass.
export const DERAIL_FLIGHT_SECONDS = 0.42;

// Made once: the timing functions run many times in each render. matches follows a change of the
// setting.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export function prefersReducedMotion() {
  if (reducedMotion.matches) {
    return true;
  }
  return false;
}

// The parts of a drive: its top speed, how long the tram speeds up, drives at top speed and
// brakes, and how far it gets in the first two parts. Every drive is long enough for top speed.
function getDriveParts(route) {
  const topSpeed = route === "fresh" ? FRESH_TOP_SPEED : TOP_SPEED;
  const speedUpSeconds = topSpeed / SPEED_UP;
  const brakeSeconds = topSpeed / SLOW_DOWN;
  const speedUpDistance = (topSpeed * speedUpSeconds) / 2;
  const brakeDistance = (topSpeed * brakeSeconds) / 2;
  const cruiseDistance = ROUTES[route].length - speedUpDistance - brakeDistance;
  return {
    topSpeed,
    speedUpSeconds,
    speedUpDistance,
    cruiseSeconds: cruiseDistance / topSpeed,
    cruiseDistance,
    brakeSeconds,
  };
}

// How long the tram waits before it sets off, in seconds. On the bottom side the lever is
// pulled first, so the tram waits for it.
export function getStartDelaySeconds(route) {
  if (route === "bottom" && !prefersReducedMotion()) {
    return SWITCH_SECONDS;
  }
  return 0;
}

// How long the tram drives a route, in seconds, without the wait at the start.
export function getDriveSeconds(route) {
  const { speedUpSeconds, cruiseSeconds, brakeSeconds } = getDriveParts(route);
  return speedUpSeconds + cruiseSeconds + brakeSeconds;
}

// How far the tram has driven on a route, seconds after it set off.
export function getDistanceAt(route, seconds) {
  const parts = getDriveParts(route);
  if (seconds <= parts.speedUpSeconds) {
    return (SPEED_UP * seconds * seconds) / 2;
  }
  const cruiseEnd = parts.speedUpSeconds + parts.cruiseSeconds;
  if (seconds <= cruiseEnd) {
    return parts.speedUpDistance + parts.topSpeed * (seconds - parts.speedUpSeconds);
  }
  const braking = Math.min(seconds - cruiseEnd, parts.brakeSeconds);
  return (
    parts.speedUpDistance +
    parts.cruiseDistance +
    parts.topSpeed * braking -
    (SLOW_DOWN * braking * braking) / 2
  );
}

// How many seconds after it set off the tram has driven distance on a route.
function getSecondsAtDistance(route, distance) {
  const parts = getDriveParts(route);
  if (distance <= parts.speedUpDistance) {
    return Math.sqrt((2 * distance) / SPEED_UP);
  }
  const brakeStart = parts.speedUpDistance + parts.cruiseDistance;
  if (distance <= brakeStart) {
    return parts.speedUpSeconds + (distance - parts.speedUpDistance) / parts.topSpeed;
  }
  // While it brakes: distance = brakeStart + v·t − a·t²/2, solved for t.
  const braked = Math.min(distance - brakeStart, (parts.topSpeed * parts.brakeSeconds) / 2);
  const brakeTime =
    (parts.topSpeed - Math.sqrt(parts.topSpeed * parts.topSpeed - 2 * SLOW_DOWN * braked)) /
    SLOW_DOWN;
  return parts.speedUpSeconds + parts.cruiseSeconds + brakeTime;
}

// How long after it set off the tram leaves the rails when it derails, in seconds.
export function getLeaveRailsSeconds() {
  return getSecondsAtDistance("bottom", getDistanceToX("bottom", DERAIL.leaveX));
}

// How long until the tram hits an item of a lineup (lineup.js), in seconds, from the vote. Its
// front touches the hand or the side of a doll, or the end of a thing. A derailed tram hits
// its passengers when it crashes on the grass.
export function getSecondsUntilHit(side, place, item) {
  if (prefersReducedMotion()) {
    return 0;
  }
  if (place === "tram") {
    return getStartDelaySeconds(side) + getLeaveRailsSeconds() + DERAIL_FLIGHT_SECONDS;
  }
  const distance = getTouchDistance(side, getItemEdge(item));
  return getStartDelaySeconds(side) + getSecondsAtDistance(side, distance);
}

// How long the vote results wait before they show, in seconds: until the first hit, on the side
// where that takes longer. stakes: { top: { label, people }, bottom: { label, people } }. PlayPage
// passes it to index.css for the bars, and waits for it before it shows the results.
export function getResultsDelaySeconds(stakes) {
  const delays = ["top", "bottom"].map((side) => {
    const { place, items } = getLineup(side, stakes[side]);
    return getSecondsUntilHit(side, place, items[0]);
  });
  return Math.max(...delays);
}
