// Plays the ride to the next question (rideOnPlan.js).
import { startRideOn } from "../motion/drive.js";
import { isPlayedToEnd, makeClock } from "./clock.js";
import { getRideOnPlan } from "./rideOnPlan.js";
import { getRideOnSounds } from "./rideSounds.js";
import { getRideOnLeans } from "./tramMoves.js";

// root: the stage of the new question. roundBefore: see startArrival (drive.js). rideOn: from getRideOn.
// Returns finished, a promise (see isPlayedToEnd), and hurry, stop and clear (clock.js).
export function playRideOn(root, roundBefore, rideOn) {
  const { away, end } = rideOn;
  const clock = makeClock(root);
  clock.animate(root.querySelector(".scene-tram"), getRideOnLeans(away.times), end);
  clock.movePlayer(getRideOnPlan(rideOn), end);
  // The scene stays where they end: the camera, the tram, and what is gone from the round before.
  const drive = startRideOn(root, roundBefore, away.times);
  drive.forEach(clock.hold);
  clock.playSounds(getRideOnSounds(rideOn));
  return {
    finished: isPlayedToEnd(clock.end()),
    hurry: clock.hurry,
    stop: clock.stop,
    clear: () => clock.clear(drive),
  };
}
