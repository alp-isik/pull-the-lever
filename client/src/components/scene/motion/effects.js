// Small Web Animations that more than one part of the scene uses.
import { HIDDEN, PLAYER_FRAMES } from "../pictures/sprites.js";
import { prefersReducedMotion } from "./timing.js";

// How long each picture of the pull shows. All of them fit in the time that the tram waits for the lever
// (timing.js: SWITCH_SECONDS).
const FRAME_MS = 60;
// How long the lever takes to go back, after a vote that failed.
export const PULL_BACK_MS = (PLAYER_FRAMES.length - 1) * FRAME_MS;

// A change at once, after a delay.
export function swapOpacity(element, opacity, delay) {
  return element.animate([{ opacity }, { opacity }], { delay, duration: 1, fill: "forwards" });
}

// An element jumps from one keyframe to the next, one step for each picture of the pull. backward:
// from the last step to the first one. With reduced motion, only the last step shows.
export function playSteps(element, keyframes, backward) {
  const animation = element.animate(
    keyframes.map((keyframe) => ({ ...keyframe, easing: "step-end" })),
    {
      duration: (keyframes.length - 1) * FRAME_MS,
      fill: "both",
      direction: backward ? "reverse" : "normal",
    },
  );
  if (prefersReducedMotion()) {
    animation.finish();
  }
  return animation;
}

// Pictures that lie on top of each other show one after the other. order: the number of the picture for
// each step. backward: see playSteps.
export function playPictures(pictures, order, backward) {
  return pictures.map((picture, number) =>
    playSteps(
      picture,
      order.map((shown) => ({ opacity: shown === number ? 1 : HIDDEN })),
      backward,
    ),
  );
}

// The grass in front of a thing that the tram threw shows when it lies still, so the thing never moves
// behind it. element: the group around the thing. delay: when it lies still.
export function showGrass(element, delay) {
  return [...element.querySelectorAll(".scene-thing-grass")].map((grass) =>
    swapOpacity(grass, 1, delay),
  );
}
