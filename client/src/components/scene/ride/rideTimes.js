// The ride: a click on the waiting tram, and the player runs to it, rides away with it, and comes back with the
// tram of the next city. This file has its times, in ms, and the way over the grass. playRide.js plays it.
// It has two parts, because the tram gets its new picture between them, out of sight. Each part starts at 0.
// Plain JavaScript without React, so the tests can run it without a browser.
import { DOLL_MIDDLE_X, PLAYER_ON_TRACK } from "../geometry.js";
import { DOOR_FOOT, DOOR_SILL } from "./door.js";

// The first part: away with the old tram.
export const AWAY = {
  // The bell. He looks up at the tram, with a small start.
  look: 0,
  run: 160,
  doorOpens: 760,
  // One little hop through the door. He is too round for it, so he gets thin.
  hop: 860,
  inside: 1060,
  doorIsShut: 1180,
  // After a beat without him, his face pops up at the window.
  face: 1240,
  wave: 1320,
  // The tram leans back and backs out.
  backOut: 1560,
  end: 2380,
};

// The second part: back with the new one.
export const BACK = {
  // He waves on the way in, and goes to the door before the tram stands.
  faceGone: 780,
  doorOpens: 880,
  // The tram stands from here on. He hops out and runs.
  hop: 980,
  lands: 1160,
  // At the lever: a hand on its grip. It is still there.
  lever: 1820,
  end: 2080,
};

// When the player stands on the lower track (the label "You"), he stays there, and the tram changes alone.
const TRAM_ALONE = { away: { backOut: 0, end: 820 }, back: { end: 980 } };

// How long the tram backs out, and rolls in.
export const BACK_OUT_MS = AWAY.end - AWAY.backOut;
export const ROLL_IN_MS = BACK.hop;

export function getRideTimes(hasRider) {
  return hasRider ? { away: AWAY, back: BACK } : TRAM_ALONE;
}

// ---------- The way ----------
// player: where he stands at the lever, how big he is there, and how many steps he takes to the tram (stagings.js).

// Each step shows half of the running frames.
export const FRAMES_PER_STEP = 3;
// He gets smaller on the way to the tram, as it is further away. In the tram he is as big as a passenger.
export const SCALE_AT_TRAM = 0.66;

// The middle of his shoes when he stands at the lever. He is left of the middle that he has with the lever.
export function getLeverSpot({ x, y, scale }) {
  return { x: x + (DOLL_MIDDLE_X - PLAYER_ON_TRACK.x) * scale, y };
}

// Where he is on the run to the tram, and how big. share: 0 at the lever, 1 at the door. Each step is a bit
// shorter than the one before by the same share as he gets smaller, so his feet do not slide.
export function getRunSpot(player, share) {
  const start = getLeverSpot(player);
  const shrink = SCALE_AT_TRAM / player.scale;
  const way = (1 - shrink ** share) / (1 - shrink);
  return {
    x: start.x + (DOOR_FOOT.x - start.x) * way,
    y: start.y + (DOOR_FOOT.y - start.y) * way,
    scale: player.scale * shrink ** share,
  };
}

// The way as points in time: { at, x, y, scale }, one for each step and one for the hop.
export function getAwayWay(player) {
  const { runSteps } = player;
  const steps = Array.from({ length: runSteps + 1 }, (_, step) => ({
    at: AWAY.run + ((AWAY.hop - AWAY.run) * step) / runSteps,
    ...getRunSpot(player, step / runSteps),
  }));
  return [...steps, { at: AWAY.inside, ...DOOR_SILL }];
}

export function getBackWay(player) {
  const { runSteps } = player;
  const steps = Array.from({ length: runSteps + 1 }, (_, step) => ({
    at: BACK.lands + ((BACK.lever - BACK.lands) * step) / runSteps,
    ...getRunSpot(player, 1 - step / runSteps),
  }));
  return [{ at: BACK.hop, ...DOOR_SILL }, ...steps];
}

// When a shoe lands on the grass, for the sounds: at the start of each step. from, to: of the run.
export function getStepTimes({ runSteps }, from, to) {
  return Array.from({ length: runSteps }, (_, step) => from + ((to - from) * step) / runSteps);
}
