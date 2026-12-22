// The ride: a press on its button, and the player runs to the waiting tram, rides away with it, and comes back with the
// tram of the next city. This file has its times, in ms, and the way over the grass. ridePlan.js says how he moves,
// and playRide.js plays it.
// It has two parts, because the tram gets its new picture between them, out of sight. Each part starts at 0.
// Plain JavaScript without React, so the tests can run it without a browser.
import { DOLL_MIDDLE_X, PLAYER_ON_TRACK } from "../geometry.js";
import { DOOR_FOOT, DOOR_SILL } from "./door.js";

// The first part: away with the old tram.
export const AWAY = {
  // The bell. He looks up at the tram, with a small start.
  look: 0,
  // He pulls back on one leg, and shoots off.
  windUp: 90,
  run: 230,
  doorOpens: 530,
  // One little hop through the door. He is too round for it, so he gets thin.
  hop: 630,
  inside: 790,
  doorIsShut: 880,
  // His face pops up at the window.
  face: 890,
  wave: 900,
  // The tram leans back and backs out.
  backOut: 910,
  end: 1600,
};

// The second part: back with the new one.
export const BACK = {
  // He waves on the way in, and goes to the door before the tram stands.
  faceGone: 480,
  doorOpens: 520,
  // The wheels stand from here on, and its body still swings forward. He hops out and runs.
  hop: 600,
  lands: 750,
  // He slides over the grass to a stop.
  brake: 1230,
  // He stands next to the lever, with his arms down, and heaves for breath.
  stands: 1330,
  end: 1600,
};

// When the player stands on the lower track (the label "You"), he stays there, and the tram changes alone.
const TRAM_ALONE = { away: { backOut: 0, end: 690 }, back: { end: 760 } };

// How long the tram backs out, and rolls in.
export const BACK_OUT_MS = AWAY.end - AWAY.backOut;
export const ROLL_IN_MS = TRAM_ALONE.back.end;

export function getRideTimes(hasRider) {
  return hasRider ? { away: AWAY, back: BACK } : TRAM_ALONE;
}

// ---------- The way ----------
// player: where he stands at the lever, how big he is there, and how many steps he takes to the tram (stagings.js).

// A step is one jump and one landing: until LANDS, as a share of the step, he is in the air and flies to the next
// spot. Then his shoe stands on that spot, until the next step starts. So no shoe slides over the grass.
export const LANDS = 0.5;
// The pictures of a run are two steps: a shoe lands, the lowest moment, the other knee comes up, and he is in the
// air. Here they are in the order in which a step shows them, each with its start, as a share of the step. The shoe
// reaches for the ground before it lands.
export const FRAMES_PER_STEP = 4;
export const STEP_FRAMES = [
  { from: 0, frame: 0 },
  { from: 0.3, frame: 1 },
  { from: LANDS, frame: 2 },
  { from: 0.74, frame: 3 },
];
// The slide to a stop at the lever, as a share of the whole way.
const BRAKE_SHARE = 0.13;
// He gets smaller on the way to the tram, as it is further away. In the tram he is as big as a passenger.
const SCALE_AT_TRAM = 0.66;

// The middle of his shoes when he stands at the lever. He is left of the middle that he has with the lever.
export function getLeverSpot({ x, y, scale }) {
  return { x: x + (DOLL_MIDDLE_X - PLAYER_ON_TRACK.x) * scale, y };
}

// Where he is on the way to the tram, and how big. share: 0 at the lever, 1 at the door. Each step is a bit
// shorter than the one before by the same share as he gets smaller.
function getSpot(player, share) {
  const start = getLeverSpot(player);
  const shrink = SCALE_AT_TRAM / player.scale;
  const way = (1 - shrink ** share) / (1 - shrink);
  return {
    x: start.x + (DOOR_FOOT.x - start.x) * way,
    y: start.y + (DOOR_FOOT.y - start.y) * way,
    scale: player.scale * shrink ** share,
  };
}

// The steps of a run from one time to another, and from one share of the way to another: each with the time and the
// spot of its jump (at, from) and of its landing (lands, to).
function getSteps(player, times, shares) {
  const { runSteps } = player;
  const getTime = (step) => times.from + ((times.to - times.from) * step) / runSteps;
  const getShare = (step) => shares.from + ((shares.to - shares.from) * step) / runSteps;
  return Array.from({ length: runSteps }, (_, step) => ({
    at: getTime(step),
    lands: getTime(step + LANDS),
    end: getTime(step + 1),
    from: getSpot(player, getShare(step)),
    to: getSpot(player, getShare(step + 1)),
  }));
}

export function getAwaySteps(player) {
  return getSteps(player, { from: AWAY.run, to: AWAY.hop }, { from: 0, to: 1 });
}

export function getBackSteps(player) {
  return getSteps(player, { from: BACK.lands, to: BACK.brake }, { from: 1, to: BRAKE_SHARE });
}

// The way as points in time: { at, x, y, scale }. He moves only between the jump and the landing of a step.
const getStepPoints = (steps) =>
  steps.flatMap(({ at, lands, from, to }) => [
    { at, ...from },
    { at: lands, ...to },
  ]);

export function getAwayWay(player) {
  const steps = getAwaySteps(player);
  return [
    ...getStepPoints(steps),
    { at: AWAY.hop, ...steps.at(-1).to },
    { at: AWAY.inside, ...DOOR_SILL },
  ];
}

export function getBackWay(player) {
  const steps = getBackSteps(player);
  return [
    { at: BACK.hop, ...DOOR_SILL },
    ...getStepPoints(steps),
    { at: BACK.brake, ...steps.at(-1).to, isBrake: true },
    { at: BACK.stands, ...getSpot(player, 0) },
  ];
}

// Where his shoes throw up dust, and when: at the start of a run a big puff, one at each landing, and two in the
// slide to a stop. size: of the puff, next to him.
const START_PUFF = 1.7;
const BRAKE_PUFF = 1.5;

export function getAwayDust(player) {
  const steps = getAwaySteps(player);
  return [
    { at: AWAY.run, size: START_PUFF, ...steps[0].from },
    ...steps.slice(0, -1).map(({ lands, to }) => ({ at: lands, size: 1, ...to })),
  ];
}

export function getBackDust(player) {
  const steps = getBackSteps(player);
  return [
    ...steps.map(({ lands, to }) => ({ at: lands, size: 1, ...to })),
    ...[1, 0.4].map((left, puff) => ({
      at: BACK.brake + 35 * puff,
      size: BRAKE_PUFF,
      ...getSpot(player, BRAKE_SHARE * left),
    })),
  ];
}
