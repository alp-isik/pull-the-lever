// When the tram and the lever move, in seconds. The results on the Play page wait for it too.
// A route is the name of one of the routes in stagings.js.
import { getItemEdge, getLineup } from "../cast/lineup.js";
import { DERAIL } from "../geometry.js";
import { getDistanceToX, getTouchDistance } from "../tram/tramPose.js";
import { getStaging } from "../useStaging.js";

// When the player pulls the lever, the tram waits this long, until the lever is over.
const SWITCH_SECONDS = 0.4;
// A derailed tram flies this long from the rails to the grass.
export const DERAIL_FLIGHT_SECONDS = 0.42;

// How fast the tram speeds up and brakes, in units per second each second.
const POWER = 1800;
// A drive is sampled this many times. The browser draws straight steps between them.
export const SAMPLES = 90;

// Made once: the timing functions run many times in each render. matches follows a change of the
// setting.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export function prefersReducedMotion() {
  return reducedMotion.matches;
}

const getRoute = (name) => getStaging().routes[name];

// The parts of a drive: the tram speeds up to the top speed of its route, drives on, and brakes to stop at the end of
// it. rampSeconds, rampDistance: how long it speeds up and how far it gets then. It brakes the same way. Every route
// is long enough for its top speed.
function getDriveParts(route) {
  const { topSpeed, length } = getRoute(route);
  const rampSeconds = topSpeed / POWER;
  const rampDistance = (topSpeed * rampSeconds) / 2;
  const cruiseDistance = length - 2 * rampDistance;
  return {
    topSpeed,
    rampSeconds,
    rampDistance,
    cruiseSeconds: cruiseDistance / topSpeed,
    cruiseDistance,
  };
}

// How long the tram waits before it sets off, in seconds. On the bottom side the lever is
// pulled first, so the tram waits for it.
export function getStartDelaySeconds(route) {
  if (prefersReducedMotion()) {
    return 0;
  }
  return route === "bottom" ? SWITCH_SECONDS : 0;
}

// How long the tram drives a route, in seconds, without the wait at the start.
export function getDriveSeconds(route) {
  const { rampSeconds, cruiseSeconds } = getDriveParts(route);
  return 2 * rampSeconds + cruiseSeconds;
}

// How far the tram has driven on a route, seconds after it set off.
export function getDistanceAt(route, seconds) {
  const { topSpeed, rampSeconds, rampDistance, cruiseSeconds, cruiseDistance } =
    getDriveParts(route);
  if (seconds <= rampSeconds) {
    return (POWER * seconds * seconds) / 2;
  }
  const cruiseEnd = rampSeconds + cruiseSeconds;
  if (seconds <= cruiseEnd) {
    return rampDistance + topSpeed * (seconds - rampSeconds);
  }
  const braking = Math.min(seconds - cruiseEnd, rampSeconds);
  return rampDistance + cruiseDistance + topSpeed * braking - (POWER * braking * braking) / 2;
}

// How many seconds after it set off the tram has driven distance on a route.
function getSecondsAtDistance(route, distance) {
  const { topSpeed, rampSeconds, rampDistance, cruiseSeconds, cruiseDistance } =
    getDriveParts(route);
  if (distance <= rampDistance) {
    return Math.sqrt((2 * distance) / POWER);
  }
  const brakeStart = rampDistance + cruiseDistance;
  if (distance <= brakeStart) {
    return rampSeconds + (distance - rampDistance) / topSpeed;
  }
  // While it brakes: distance = brakeStart + v·t − a·t²/2, solved for t.
  const braked = Math.min(distance - brakeStart, rampDistance);
  const brakeTime = (topSpeed - Math.sqrt(topSpeed * topSpeed - 2 * POWER * braked)) / POWER;
  return rampSeconds + cruiseSeconds + brakeTime;
}

// How long after it set off the tram leaves the rails when it derails, in seconds.
export function getLeaveRailsSeconds() {
  return getSecondsAtDistance("bottom", getDistanceToX(getRoute("bottom"), DERAIL.leaveX));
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
  return getSecondsUntilTouch(side, getItemEdge(item));
}

// How long until the front of the tram touches an outline, in seconds, from the vote. edge: { x, y } of its points.
export function getSecondsUntilTouch(side, edge) {
  const distance = getTouchDistance(getRoute(side), edge);
  return getStartDelaySeconds(side) + getSecondsAtDistance(side, distance);
}

// How long the vote results wait before they show, in seconds: until the first hit, on the side
// where that takes longer. stakes: { top: { label, people }, bottom: { label, people } }.
export function getResultsDelaySeconds(stakes) {
  const delays = ["top", "bottom"].map((side) => {
    const { place, items } = getLineup(side, stakes[side]);
    return getSecondsUntilHit(side, place, items[0]);
  });
  return Math.max(...delays);
}
