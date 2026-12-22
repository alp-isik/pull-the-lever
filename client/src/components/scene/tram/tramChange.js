// The motion of a change of the waiting tram (TramButton.jsx), as Web Animations: the old one backs out of
// sight, and the next one rolls in.
import { prefersReducedMotion } from "../motion/timing.js";
import { getTramPose, getViewLayout, TRAM_VIEWS } from "./tramPose.js";

// A change of the waiting tram: how long the old one needs to back out of sight, and the next one to roll in.
const BACK_OUT_MS = 820;
const ROLL_IN_MS = 980;
// How far the body of a tram leans over its wheels, in degrees: back before it backs out, and forward when
// it brakes. With the lean back it also comes forward this far, in scene units.
const LEAN_BACK = 2.2;
const LEAN_FORWARD = -1.8;
const SWING_BACK = 7;
// A tram that is out of sight is this far past the edge of the window with its picture, in scene units:
// room for its shadow, and for the frame in which the picture changes.
const PAST_THE_EDGE = 40;

// The waiting tram at x, moved from its place. lean: its body leans this many degrees over its wheels, which
// stay on the rail.
function getLeaningPose(x, lean) {
  const { y } = getTramPose("top", 0);
  return `translate(${x}px, ${y}px) skewX(${lean}deg) translateY(${-y}px)`;
}

// How far the waiting tram is from being out of sight at the left side of the window, in scene units.
// tram: its element.
function getWayOut(tram) {
  const picture = tram.querySelector(".scene-tram-picture").getBoundingClientRect();
  const view = tram.closest(".scene-window").getBoundingClientRect();
  const { imageWidth } = getViewLayout(TRAM_VIEWS[0]);
  return ((picture.right - view.left) * imageWidth) / picture.width + PAST_THE_EDGE;
}

// The waiting tram backs out to the left, the way it came, and the next one rolls in from there to its place
// (TramButton.jsx). It is one element: out of sight it gets the next picture, and its passengers stay in it.
// changePicture: does that. The promise ends with the motion.
export async function playTramChange(root, changePicture) {
  const tram = root.querySelector(".scene-tram");
  const wayOut = getWayOut(tram);
  const backOut = tram.animate(
    [
      { transform: getLeaningPose(0, 0), easing: "ease-in-out" },
      {
        transform: getLeaningPose(SWING_BACK, LEAN_BACK),
        offset: 0.24,
        easing: "cubic-bezier(0.55, 0, 0.9, 0.65)",
      },
      { transform: getLeaningPose(-wayOut, 0) },
    ],
    { duration: BACK_OUT_MS, fill: "forwards" },
  );
  await backOut.finished;
  changePicture();
  const rollIn = tram.animate(
    [
      { transform: getLeaningPose(-wayOut, 0), easing: "cubic-bezier(0.15, 0.55, 0.45, 1)" },
      { transform: getLeaningPose(0, LEAN_FORWARD), offset: 0.78, easing: "ease-in-out" },
      { transform: getLeaningPose(0, 0) },
    ],
    { duration: ROLL_IN_MS },
  );
  backOut.cancel();
  await rollIn.finished;
}

// How long that takes, in seconds.
export function getTramChangeSeconds() {
  if (prefersReducedMotion()) {
    return 0;
  }
  return (BACK_OUT_MS + ROLL_IN_MS) / 1000;
}
