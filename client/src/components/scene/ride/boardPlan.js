// The ride along with the tram. After a vote the player runs from the lever to the tram that waits next to it, hops in,
// and it sets off with him at the front window. He sees the hit from there, and stays in the tram until the next
// question: there he hops out when it stands, and runs to the lever. That is the way back of the ride to the next city
// (rideTimes.js).
// Plain JavaScript without React, so the tests can run it without a browser.
import { DOOR_FOOT, DOOR_SILL } from "./door.js";
import { getFacePlan, getGetInPlan, getGetOutPlan, joinPlans } from "./ridePlan.js";
import { BACK, getLeverSpot, getRunBack, makeRunAway, makeWay } from "./rideTimes.js";

// The times from the moment that he turns to the tram, in ms, like those of AWAY. He is in a hurry: few and long steps,
// and the tram sets off when he has landed in it. The door shuts behind him while it rolls.
const BOARD = {
  start: 0,
  windUp: 0,
  run: 90,
  doorOpens: 250,
  hop: 450,
  inside: 585,
  doorIsShut: 690,
  face: 700,
};
const BOARD_STEPS = 4;
// He sees it coming this long before the hit.
const GASP_MS = 190;
// In the next question he calms down, in two steps.
const CALM_MS = [250, 420];

// player: see stagings.js. turnsAt, leaves: when he turns to the tram and when it sets off, in ms from the vote.
// Returns { times, steps, spots, dust }: see makeRunAway.
export function getBoardRun(player, { turnsAt, leaves }) {
  const times = Object.fromEntries(Object.entries(BOARD).map(([name, at]) => [name, turnsAt + at]));
  return makeRunAway({
    way: makeWay(getLeverSpot(player), player.scale, DOOR_FOOT),
    count: BOARD_STEPS,
    times: { ...times, leaves },
    sill: DOOR_SILL,
  });
}

// hitMs: when the tram hits the first one.
export function getBoardPlan(run, hitMs) {
  const { face } = run.times;
  return joinPlans(
    getGetInPlan(run),
    getFacePlan(
      [
        { at: 0, picture: null },
        { at: face, picture: "worried" },
        { at: hitMs - GASP_MS, picture: "gasp" },
        { at: hitMs, picture: "shocked" },
      ],
      { comesUp: face, jumps: hitMs },
    ),
  );
}

// driveMs: how long the tram drives to the next question. He hops out when the wheels stand.
// Returns { run, runAt, end }: his run back, when that part starts, and when he is at the lever.
export function getRideOn(player, driveMs) {
  const runAt = driveMs - BACK.hop;
  return { run: getRunBack(player), runAt, end: runAt + BACK.end };
}

export function getRideOnPlan({ run, runAt }) {
  const [gaspAt, worryAt] = CALM_MS;
  const facePlan = getFacePlan(
    [
      { at: 0, picture: "shocked" },
      { at: gaspAt, picture: "gasp" },
      { at: worryAt, picture: "worried" },
      { at: runAt + BACK.doorOpens, picture: null },
    ],
    { goesDown: runAt + BACK.faceGone, isGone: runAt + BACK.doorOpens },
  );
  return joinPlans(facePlan, getGetOutPlan(run, runAt));
}
