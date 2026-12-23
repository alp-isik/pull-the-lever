// One clock for all that moves and sounds on a ride, as Web Animations: each element has one animation that is as long
// as the part of the ride, so a hurry only changes the speed of all of them.
import { HIDDEN } from "../pictures/sprites.js";
import { stopRideSounds } from "./rideSounds.js";
import { getPictureOpacity, jump } from "./ridePlan.js";

// After a press during the ride.
const HURRY_SPEED = 2;
// A tab in the background gets no frames, or one a second, and all moments that it missed end in its next frame. A sound
// this long after its moment is one of those.
const LATE_MS = 100;

function isLate(moment, at) {
  const end = moment.startTime + at / moment.playbackRate;
  return document.timeline.currentTime - end > LATE_MS;
}

// The points as keyframes for a part of this length. The first and the last one hold to its ends.
function toKeyframes(points, length) {
  const keyframes = points.map(({ at, ...keyframe }) => ({ ...keyframe, offset: at / length }));
  if (keyframes[0].offset > 0) {
    keyframes.unshift({ ...keyframes[0], easing: "linear", offset: 0 });
  }
  if (keyframes.at(-1).offset < 1) {
    keyframes.push({ ...keyframes.at(-1), offset: 1 });
  }
  return keyframes;
}

// root: the stage. Returns:
// - animate, playSounds, movePlayer: start a part of the ride. hold: takes an animation from elsewhere into the clock.
// - startPart: what runs now stays until the function that it returns is called. The next part has its place then.
// - end: a promise of the end of the first animation of this part. It fails when the ride is stopped.
// - hurry: the rest goes at double speed. stop: ends it at once, when the scene goes away.
// - clear: takes the last positions away, when the page has no rider any more, but not those of the animations in kept.
export function makeClock(root) {
  let speed = 1;
  let running = [];

  function hold(animation) {
    animation.updatePlaybackRate(speed);
    running.push(animation);
  }

  function animate(element, points, length) {
    hold(element.animate(toKeyframes(points, length), { duration: length, fill: "both" }));
  }

  function animateAll(selector, points, length) {
    root.querySelectorAll(selector).forEach((element) => animate(element, points, length));
  }

  // The player with the lever is one painted picture. During the ride the lever stands alone. Only the first picture
  // stays ready, for the end of the ride.
  function showLeverAlone(length) {
    root.querySelectorAll(".scene-round .scene-player-frame").forEach((frame, index) => {
      animate(frame, [{ at: 0, opacity: index === 0 ? HIDDEN : 0 }], length);
    });
    animateAll(".scene-round .scene-player > ellipse", [{ at: 0, opacity: 0 }], length);
    animateAll(".scene-ride-lever", [{ at: 0, opacity: 1 }], length);
  }

  function clear(kept = []) {
    running.filter((animation) => !kept.includes(animation)).forEach((one) => one.cancel());
  }

  return {
    hold,
    animate,
    // plan: see ridePlan.js.
    movePlayer({ pictures, moves }, length) {
      for (const [selector, points] of Object.entries(pictures)) {
        for (const picture of root.querySelectorAll(`${selector} .scene-ride-picture`)) {
          animate(picture, jump(getPictureOpacity(points, picture.dataset.picture)), length);
        }
      }
      Object.entries(moves).forEach(([selector, points]) => animateAll(selector, points, length));
      showLeverAlone(length);
    },
    // Each sound has an empty animation that ends at its moment. A timer would not follow a hurry.
    // sounds: a list of { at, play, goesOn }. goesOn: it starts or ends a sound that goes on, so it counts also when late.
    playSounds(sounds) {
      for (const { at, play, goesOn = false } of sounds) {
        const moment = root.animate(null, { duration: at });
        hold(moment);
        const playInTime = () => (goesOn || !isLate(moment, at)) && play();
        // A ride that stops never gets there.
        moment.finished.then(playInTime, () => {});
      }
    },
    startPart() {
      const before = running;
      running = [];
      return () => before.forEach((animation) => animation.cancel());
    },
    end: () => running[0].finished,
    hurry() {
      speed = HURRY_SPEED;
      running.forEach((animation) => animation.updatePlaybackRate(speed));
    },
    stop() {
      clear();
      stopRideSounds();
    },
    clear,
  };
}

// The end of a ride: a promise of true, or of false when it was stopped, which cancels its animations.
export async function isPlayedToEnd(ride) {
  try {
    await ride;
    return true;
  } catch (error) {
    if (error.name !== "AbortError") {
      throw error;
    }
    return false;
  }
}
