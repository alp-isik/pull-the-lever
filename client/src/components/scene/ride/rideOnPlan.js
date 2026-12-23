// The ride to the next question, after a press on "Next dilemma": the trolley stands where the drive after the vote
// ended. The player sprints to it, squeezes in, waves on the way, hops out at the next lever and runs to it. The last
// part is the way back of the ride to the next city (rideTimes.js).
// All places are those of the new question: the round before lies one tile to the left, and after a pull one step
// higher.
// Plain JavaScript without React, so the tests can run it without a browser.
import { STEP, TILE_WIDTH, WAIT_X } from "../geometry.js";
import { DOOR_FOOT, DOOR_SILL } from "./door.js";
import { getAwayPlan, getBackPlan } from "./ridePlan.js";
import { AWAY, BACK, getLeverSpot, getRunBack, makeRunAway, makeWay } from "./rideTimes.js";

// When he shoots off, and how long one step of the sprint takes.
const RUN_AT = 100;
const STEP_MS = 72;
// How far one step takes him, next to his size.
const STEP_LENGTH = 165;
// The tram pulls off when he is just inside, before its door is shut.
const LEAVES_AFTER_INSIDE = 40;

// How long the way to the door is, in his steps: see makeWay.
function countSteps(way) {
  let length = 0;
  for (let share = 0; share < 1; share += 0.05) {
    const [a, b] = [way(share), way(Math.min(1, share + 0.05))];
    length += Math.hypot(b.x - a.x, b.y - a.y) / a.scale;
  }
  return Math.round(length / STEP_LENGTH);
}

// The times of the first part, in ms from the press, like those of AWAY. From the hop into the door on, they are the
// same as on the other ride.
function getCatchTimes(count) {
  const hop = RUN_AT + count * STEP_MS;
  const later = hop - AWAY.hop;
  return {
    windUp: 0,
    run: RUN_AT,
    doorOpens: AWAY.doorOpens + later,
    hop,
    inside: AWAY.inside + later,
    doorIsShut: AWAY.doorIsShut + later,
    face: AWAY.face + later,
    wave: AWAY.wave + later,
  };
}

// staging: see stagings.js. pickedSide: of the round before. driveMs: how long the tram drives to this tile.
// Returns { away, back, backAt, end }: the two runs, when the second one starts, and the end of the ride. away.times
// also has when the tram leaves and stands, and the end of the first run.
export function getRideOn({ player, routes, rideWays }, pickedSide, driveMs) {
  const isPulled = pickedSide === "bottom";
  const beforeY = isPulled ? -STEP : 0;
  const route = isPulled ? routes.rideOnAfterPull : routes.rideOn;
  // How far left of its wait the tram stands.
  const tramX = route.points[0][0] - WAIT_X;
  const lever = getLeverSpot(player);
  const start = { x: lever.x - TILE_WIDTH, y: lever.y + beforeY };
  const door = { x: DOOR_FOOT.x + tramX, y: DOOR_FOOT.y };
  const bends = rideWays[pickedSide].map(([x, y]) => [x - TILE_WIDTH, y + beforeY]);
  const way = makeWay(start, player.scale, door, bends);
  const count = countSteps(way);

  const times = getCatchTimes(count);
  times.leaves = times.inside + LEAVES_AFTER_INSIDE;
  times.stands = times.leaves + driveMs;
  // He hops out when the wheels stand.
  const backAt = times.stands - BACK.hop;
  times.end = backAt;
  return {
    away: makeRunAway({
      way,
      count,
      times,
      sill: { ...DOOR_SILL, x: DOOR_SILL.x + tramX },
    }),
    back: getRunBack(player),
    backAt,
    end: backAt + BACK.end,
  };
}

// Both runs as one plan (see ridePlan.js).
export function getRideOnPlan({ away, back, backAt }) {
  const first = getAwayPlan(away);
  const second = getBackPlan(back);
  const join = (part) => {
    const selectors = new Set([...Object.keys(first[part]), ...Object.keys(second[part])]);
    return Object.fromEntries(
      [...selectors].map((selector) => [
        selector,
        [
          ...(first[part][selector] ?? []),
          ...(second[part][selector] ?? []).map(({ at, ...point }) => ({
            at: at + backAt,
            ...point,
          })),
        ],
      ]),
    );
  };
  return { pictures: join("pictures"), moves: join("moves") };
}
