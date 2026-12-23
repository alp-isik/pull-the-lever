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

// Plays the points on one element. length: of the part of the ride, in ms. Returns the animation.
export function animatePoints(element, points, length) {
  return element.animate(toKeyframes(points, length), { duration: length, fill: "both" });
}

// Moves the player by a plan (ridePlan.js). leavesAt: when the painted picture of him with the lever makes room for him.
// From then on the lever stands alone. The picture stays ready, for the moment when he is back. Returns the animations.
export function animatePlayer(root, { pictures, moves }, length, leavesAt = 0) {
  const animateAll = (selector, points) =>
    [...root.querySelectorAll(selector)].map((element) => animatePoints(element, points, length));
  const hide = (opacity) =>
    jump([...(leavesAt > 0 ? [{ at: 0, opacity: 1 }] : []), { at: leavesAt, opacity }]);
  return [
    ...Object.entries(pictures).flatMap(([selector, points]) =>
      [...root.querySelectorAll(`${selector} .scene-ride-picture`)].map((picture) =>
        animatePoints(picture, jump(getPictureOpacity(points, picture.dataset.picture)), length),
      ),
    ),
    ...Object.entries(moves).flatMap(([selector, points]) => animateAll(selector, points)),
    ...animateAll(".scene-round .scene-hands-down", hide(HIDDEN)),
    ...animateAll(".scene-round .scene-player > ellipse", hide(0)),
    ...animateAll(
      ".scene-ride-lever",
      jump([
        { at: 0, opacity: leavesAt > 0 ? HIDDEN : 1 },
        { at: leavesAt, opacity: 1 },
      ]),
    ),
  ];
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
    hold(animatePoints(element, points, length));
  }

  function clear(kept = []) {
    running.filter((animation) => !kept.includes(animation)).forEach((one) => one.cancel());
  }

  return {
    hold,
    animate,
    movePlayer: (plan, length) => animatePlayer(root, plan, length).forEach(hold),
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
