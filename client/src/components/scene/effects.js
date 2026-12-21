// Small Web Animations that more than one part of the scene uses.
import { HIDDEN } from "./sprites.js";
import { prefersReducedMotion } from "./timing.js";

// How long each picture of the pull shows. All of them fit in the time that the tram waits for the lever
// (timing.js: SWITCH_SECONDS).
const FRAME_MS = 60;

// A change at once, after a delay.
export function swapOpacity(element, opacity, delay) {
  return element.animate([{ opacity }, { opacity }], { delay, duration: 1, fill: "forwards" });
}

// Pictures that lie on top of each other show one after the other. order: the number of the picture for
// each step. backward: from the last step to the first one. With reduced motion, only the last step
// shows.
export function playPictures(pictures, order, backward) {
  const animations = pictures.map((picture, number) =>
    picture.animate(
      order.map((shown) => ({ opacity: shown === number ? 1 : HIDDEN, easing: "step-end" })),
      {
        duration: (order.length - 1) * FRAME_MS,
        fill: "both",
        direction: backward ? "reverse" : "normal",
      },
    ),
  );
  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// The grass in front of a thing that the tram threw shows when it lies still, so the thing never moves
// behind it. element: the group around the thing. delay: when it lies still.
export function showGrass(element, delay) {
  return [...element.querySelectorAll(".scene-thing-grass")].map((grass) =>
    swapOpacity(grass, 1, delay),
  );
}
