// Plays the ride along with the tram (boardPlan.js): how the player gets on it after a vote, and the drive to the next
// question, where he gets out.
import { startArrival } from "../motion/drive.js";
import { getStartDelaySeconds } from "../motion/timing.js";
import { getStaging } from "../useStaging.js";
import { getBoardPlan, getBoardRun, getRideOn, getRideOnPlan } from "./boardPlan.js";
import { animatePlayer, animatePoints, isPlayedToEnd, makeClock } from "./clock.js";
import { getBoardSounds, getRideOnSounds } from "./rideSounds.js";
import { getBoardLeans, getRideOnLeans, stopRocking } from "./tramMoves.js";

// The last picture of his face comes after the hit, and nothing moves much longer.
const AFTER_HIT_MS = 400;

// He turns to the tram when it would leave without him: after a pull that is when the lever is over.
export const getBoarding = (pickedSide) =>
  getBoardRun(getStaging().player, {
    turnsAt: getStartDelaySeconds(pickedSide) * 1000,
    leaves: getStartDelaySeconds(pickedSide, true) * 1000,
  });

// run: from getBoarding. hitMs: when the tram hits the first one. Returns the animations: they are a part of the drive
// (drive.js), so a rewind turns them around too.
export function startBoarding(root, run, hitMs) {
  const tram = root.querySelector(".scene-tram");
  const length = hitMs + AFTER_HIT_MS;
  stopRocking(tram);
  return [
    animatePoints(tram, getBoardLeans(run.times), length),
    ...animatePlayer(root, getBoardPlan(run, hitMs), length, run.times.start),
  ];
}

// The sounds of getting on, as { at, play }, at in seconds from the vote.
export const getBoardingSounds = (run) =>
  getBoardSounds(run).map(({ at, play }) => ({ at: at / 1000, play }));

export const getRideAlong = (driveMs) => getRideOn(getStaging().player, driveMs);

// root: the stage of the new question. roundBefore: see startArrival (drive.js). rideOn: from getRideAlong.
// Returns finished, a promise (see isPlayedToEnd), and hurry, stop and clear (clock.js).
export function playRideAlong(root, roundBefore, rideOn, driveMs) {
  const clock = makeClock(root);
  clock.animate(root.querySelector(".scene-tram"), getRideOnLeans(driveMs), rideOn.end);
  clock.movePlayer(getRideOnPlan(rideOn), rideOn.end);
  // The scene stays where they end: the camera, the tram, and what is gone from the round before.
  const drive = startArrival(root, roundBefore);
  drive.forEach(clock.hold);
  clock.playSounds(getRideOnSounds(rideOn, driveMs));
  return {
    finished: isPlayedToEnd(clock.end()),
    hurry: clock.hurry,
    stop: clock.stop,
    clear: () => clock.clear(drive),
  };
}
