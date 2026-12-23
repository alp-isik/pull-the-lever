// The motion of the waiting tram on the ride (playRide.js): the old one backs out of sight, and the next one
// rolls in. As points in time: keyframes with a time in ms (at).
import { BACK_OUT_MS, ROLL_IN_MS } from "./rideTimes.js";
import { WAITING_POSE } from "../tram/tramPose.js";
import { getViewLayout, TRAM_VIEWS } from "../tram/tramViews.js";

// How far the body of a tram leans over its wheels, in degrees: back before it backs out, and forward when
// it brakes. With the lean back it also comes forward this far, in scene units.
const LEAN_BACK = 2.2;
const LEAN_FORWARD = -1.8;
const SWING_BACK = 7;
// It rocks when the player lands in it: a lean to one side and to the other, and the times of them.
const LANDING_ROCK = [
  { after: 40, lean: 1.7 },
  { after: 80, lean: -1 },
  { after: 115, lean: 0 },
];
// A tram that is out of sight is this far past the edge of the window with its picture, in scene units:
// room for its shadow, and for the frame in which the picture changes.
const PAST_THE_EDGE = 30;

// The waiting tram rocks at first ("tram-wait" in scene.css). It goes on softly from where it is to its place, so
// the door is where the player hops. tram: its element.
export function stopRocking(tram) {
  const body = tram.querySelector(".tram-wait");
  const { transform } = getComputedStyle(body);
  body.getAnimations().forEach((rocking) => rocking.finish());
  body.animate([{ transform }, { transform: "none" }], { duration: 200, easing: "ease-out" });
}

// The waiting tram at x, moved from its place. lean: its body leans this many degrees over its wheels, which
// stay on the rail.
function getLeaningPose(x, lean) {
  const { y } = WAITING_POSE;
  return `translate(${x}px, ${y}px) skewX(${lean}deg) translateY(${-y}px)`;
}

// How far the waiting tram is from being out of sight at the left side of the window, in scene units.
// tram: its element.
export function getWayOut(tram) {
  const picture = tram.querySelector(".scene-tram-picture").getBoundingClientRect();
  const view = tram.closest(".scene-window").getBoundingClientRect();
  const { imageWidth } = getViewLayout(TRAM_VIEWS[0]);
  return ((picture.right - view.left) * imageWidth) / picture.width + PAST_THE_EDGE;
}

// It backs out to the left, the way it came. backOut: when. inside: when the player lands in it, if he does.
export function getBackOutPoints(wayOut, { backOut, inside }) {
  const rock = inside === undefined ? [] : LANDING_ROCK;
  return [
    { at: 0, transform: getLeaningPose(0, 0) },
    ...(inside > 0 ? [{ at: inside, transform: getLeaningPose(0, 0), easing: "ease-out" }] : []),
    ...rock.map(({ after, lean }) => ({
      at: inside + after,
      transform: getLeaningPose(0, lean),
      easing: "ease-in-out",
    })),
    { at: backOut, transform: getLeaningPose(0, 0), easing: "ease-in-out" },
    {
      at: backOut + 0.24 * BACK_OUT_MS,
      transform: getLeaningPose(SWING_BACK, LEAN_BACK),
      easing: "cubic-bezier(0.55, 0, 0.9, 0.65)",
    },
    { at: backOut + BACK_OUT_MS, transform: getLeaningPose(-wayOut, 0) },
  ];
}

// Where the drive moves the tram (drive.js), its body only leans over its wheels here.
const lean = (at, degrees) => ({
  at,
  transform: getLeaningPose(0, degrees),
  easing: "ease-in-out",
});

// It rocks when he lands in it, and leans back as it pulls off. Long before the hit it is upright again: the hit counts
// with its painted front. times: see getBoardRun in boardPlan.js.
export function getBoardLeans({ inside, leaves }) {
  return [
    lean(inside, 0),
    lean(leaves + 60, LANDING_ROCK[0].lean),
    lean(leaves + 200, LEAN_BACK),
    lean(leaves + 480, 0),
  ];
}

// On the drive to the next question: back as it pulls off, and forward as it brakes. stands: when its wheels stand.
export function getRideOnLeans(stands) {
  const middle = stands / 2;
  return [
    lean(0, 0),
    lean(200, LEAN_BACK),
    lean(middle - 60, LEAN_BACK / 2),
    lean(middle + 180, LEAN_FORWARD),
    lean(stands, LEAN_FORWARD),
    lean(stands + 160, -LEAN_FORWARD / 2),
    lean(stands + 330, 0),
  ];
}

// The next one rolls in from there to its place. It is one element: out of sight it gets the next picture, and its
// passengers stay in it.
export function getRollInPoints(wayOut) {
  return [
    { at: 0, transform: getLeaningPose(-wayOut, 0), easing: "cubic-bezier(0.15, 0.55, 0.45, 1)" },
    { at: 0.78 * ROLL_IN_MS, transform: getLeaningPose(0, LEAN_FORWARD), easing: "ease-in-out" },
    { at: ROLL_IN_MS, transform: getLeaningPose(0, 0) },
  ];
}
