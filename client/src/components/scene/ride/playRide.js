// Plays the ride to the next city (rideTimes.js, ridePlan.js), after a press on the button in the header.
import { getStaging } from "../useStaging.js";
import { isPlayedToEnd, makeClock } from "./clock.js";
import { getAwayPlan, getBackPlan } from "./ridePlan.js";
import { getAwaySounds, getBackSounds } from "./rideSounds.js";
import { getRideTimes, getRuns } from "./rideTimes.js";
import { getBackOutPoints, getRollInPoints, getWayOut } from "./tramMoves.js";

// The first ones after the start belong to a double click.
const DOUBLE_CLICK_MS = 400;

// root: the stage. hasRider: see getRideTimes. changePicture: gives the tram out of sight its next city.
// Returns finished, a promise (see isPlayedToEnd), and hurry, stop and clear (clock.js).
export function playRide(root, { hasRider, changePicture }) {
  const times = getRideTimes(hasRider);
  const runs = getRuns(getStaging().player);
  const tram = root.querySelector(".scene-tram");
  const wayOut = getWayOut(tram);
  const startTime = performance.now();
  const clock = makeClock(root);

  async function playPart({ getPlan, run, length, tramPoints, sounds }) {
    const endPartBefore = clock.startPart();
    clock.animate(tram, tramPoints, length);
    if (hasRider) {
      clock.movePlayer(getPlan(run), length);
    }
    clock.playSounds(sounds);
    endPartBefore();
    await clock.end();
  }

  async function play() {
    stopRocking(tram);
    await playPart({
      getPlan: getAwayPlan,
      run: runs.away,
      length: times.away.end,
      tramPoints: getBackOutPoints(wayOut, times.away),
      sounds: getAwaySounds(hasRider, runs.away),
    });
    changePicture();
    await playPart({
      getPlan: getBackPlan,
      run: runs.back,
      length: times.back.end,
      tramPoints: getRollInPoints(wayOut),
      sounds: getBackSounds(hasRider, runs.back),
    });
  }

  return {
    finished: isPlayedToEnd(play()),
    hurry() {
      if (performance.now() - startTime > DOUBLE_CLICK_MS) {
        clock.hurry();
      }
    },
    stop: clock.stop,
    clear: clock.clear,
  };
}

// The waiting tram rocks at first ("tram-wait" in scene.css). It goes on softly from where it is to its place, so
// the door is where the player hops.
function stopRocking(tram) {
  const body = tram.querySelector(".tram-wait");
  const { transform } = getComputedStyle(body);
  body.getAnimations().forEach((rocking) => rocking.finish());
  body.animate([{ transform }, { transform: "none" }], { duration: 200, easing: "ease-out" });
}
