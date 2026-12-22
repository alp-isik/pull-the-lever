// How the player moves on the ride: what shows and what moves, as points in time. A point is a keyframe with its time
// (at, in ms) in place of an offset. The times and the way: rideTimes.js. playRide.js plays the points.
import { PASSENGER_SCALE } from "../geometry.js";
import { HIDDEN } from "../pictures/sprites.js";
import {
  AWAY,
  BACK,
  FRAMES_PER_STEP,
  getAwayDust,
  getAwaySteps,
  getAwayWay,
  getBackDust,
  getBackSteps,
  getBackWay,
  STEP_FRAMES,
} from "./rideTimes.js";

// How he hops: this high, in units of his full size, and how wide and high he gets on the way. The door is
// narrower than he is.
const HOP_HEIGHT = 34;
const SQUAT = "scale(1.1, 0.86)";
const THIN = "scale(0.72, 1.03)";
const STARTLE = 9;
// Before the run he goes down and back, and shoots off long and thin.
const WIND_UP = "translate(-9px, 0px) scale(1.12, 0.84)";
const SHOOT_OFF = "scale(0.9, 1.12)";
// He sprints with far too much power: each step lifts him this high, in units of his full size.
const STEP_HEIGHT = 13;
// While a shoe stands on its spot, his body goes on over it by this share of the step, and he is about this high.
// So he does not stop at each step.
const CARRY = 0.45;
const BODY_HEIGHT = 130;
// He leans back while he slides to a stop, and comes upright with a small bounce.
const LEAN_BACK = "rotate(9deg)";
// Out of breath: his shoulders sink, go up and sink again.
const HEAVE = [
  { after: 0, transform: "scale(1.03, 0.95)" },
  { after: 90, transform: "scale(0.985, 1.045)" },
  { after: 185, transform: "scale(1.025, 0.965)" },
  { after: 270, transform: "scale(1, 1)" },
];
// A puff of dust: how big it is at first and at the end, next to him, how far it rises, and how long it is there.
const PUFF = { from: 0.08, to: 0.24, rise: 8, ms: 230 };
// The arm at the window: straight up, before it goes down in there, and its two ends of a wave, in degrees.
const ARM_UP = "translateY(0px) rotate(0deg)";
const ARM_DOWN = "translateY(60px) rotate(0deg)";
const WAVE = [6, 42];
const WAVE_MS = 110;
// The face waits this far under the window.
const FACE_DOWN = "translateY(58px)";
// A folded half of the door is this share of its width.
const FOLDED = 0.2;

// Jumps from one point to the next.
export const jump = (points) => points.map((point) => ({ ...point, easing: "step-end" }));

const place = ({ at, x, y, scale }) => ({
  at,
  transform: `translate(${x}px, ${y}px) scale(${scale})`,
});

// The pictures of a run by their time. The first one is him in the air, the last of the two steps before.
function getRunFrames(steps, name) {
  const count = 2 * FRAMES_PER_STEP;
  return steps.flatMap(({ at, end }, step) =>
    STEP_FRAMES.map(({ from, frame }) => ({
      at: at + (end - at) * from,
      picture: `${name}-${((step * FRAMES_PER_STEP + frame + count - 1) % count) + 1}`,
    })),
  );
}

// How his body moves over his shoes: up and down through the air, and forward over the shoe that stands. Both turn
// around the shoes, so those stay on their spot.
function getRunMoves(steps) {
  return steps.flatMap(({ at, lands, end, from, to }) => {
    const carry = (share) => {
      const x = ((to.x - from.x) / to.scale) * CARRY * share;
      const y = ((to.y - from.y) / to.scale) * CARRY * share;
      const lean = (-Math.atan(x / BODY_HEIGHT) * 180) / Math.PI;
      return `skewX(${lean}deg) scaleY(${1 - y / BODY_HEIGHT})`;
    };
    const lift = (height, share) => `translateY(${-height}px) ${carry(share)}`;
    return [
      { at, transform: lift(0, 0.5), easing: "ease-out" },
      { at: (at + lands) / 2, transform: lift(STEP_HEIGHT, 0), easing: "ease-in" },
      { at: lands, transform: lift(0, -0.5) },
      { at: end, transform: lift(0, 0.5) },
    ];
  });
}

// The shadow stays on the grass, and gets smaller while he is in the air.
function getShadowMoves(steps) {
  return steps.flatMap(({ at, lands }) => [
    { at, transform: "none", easing: "ease-out" },
    { at: (at + lands) / 2, transform: "scale(0.72)", easing: "ease-in" },
    { at: lands, transform: "none" },
  ]);
}

// Each puff of dust: it is there from the moment of its shoe on, grows on its spot, and fades away.
function getDustMoves(way, puffs) {
  const getPoint = (at, size, share, opacity) => ({
    at: at + PUFF.ms * share,
    opacity,
    transform: `translateY(${-PUFF.rise * share}px) scale(${(PUFF.from + (PUFF.to - PUFF.from) * share ** 0.5) * size})`,
  });
  return Object.fromEntries(
    puffs.map(({ at, size }, index) => [
      `.scene-rider-dust[data-puff="${way}-${index}"]`,
      [
        { ...getPoint(at, size, 0, 0), easing: "step-end" },
        ...[0, 0.2, 0.5].map((share) => getPoint(at, size, share, 1)),
        getPoint(at, size, 1, 0),
      ],
    ]),
  );
}

// The points of the arm from one time to another: from side to side.
function getWave(from, to) {
  const count = Math.floor((to - from) / WAVE_MS);
  return Array.from({ length: count + 1 }, (_, turn) => ({
    at: from + turn * WAVE_MS,
    transform: `translateY(0px) rotate(${WAVE[(turn + 1) % 2]}deg)`,
    easing: "ease-in-out",
  }));
}

// Each part: what shows when. pictures: { at, picture }, for the pictures of a group, where a null shows none.
// moves: the points of an element. player: see rideTimes.js.
export const getAwayPlan = (player, steps = getAwaySteps(player)) => ({
  pictures: {
    ".scene-rider-body": [
      { at: 0, picture: "look" },
      { at: AWAY.windUp, picture: "wind-up" },
      ...getRunFrames(steps, "away"),
      { at: AWAY.hop, picture: "hop-in" },
      { at: AWAY.inside, picture: null },
    ],
    ".scene-rider-inside": [
      { at: 0, picture: null },
      { at: AWAY.inside, picture: "hop-in" },
      { at: AWAY.doorIsShut, picture: null },
    ],
    ".scene-rider-face": [
      { at: 0, picture: null },
      { at: AWAY.face, picture: "smile" },
    ],
    ".scene-rider-arm": [
      { at: 0, picture: null },
      { at: AWAY.face, picture: "arm" },
    ],
  },
  moves: {
    ".scene-rider": getAwayWay(player).map(place),
    ".scene-rider-shadow": [
      ...getShadowMoves(steps),
      { at: AWAY.hop, opacity: 1, transform: "none" },
      { at: AWAY.hop + 70, opacity: 0, transform: "scale(0.6)" },
    ],
    ...getDustMoves("away", getAwayDust(player)),
    ".scene-rider-body": [
      { at: 0, transform: "none", easing: "ease-out" },
      { at: 45, transform: `translateY(${-STARTLE}px)`, easing: "ease-in" },
      { at: AWAY.windUp, transform: "none", easing: "ease-out" },
      { at: AWAY.run - 40, transform: WIND_UP, easing: "ease-in" },
      { at: AWAY.run - 1, transform: SHOOT_OFF },
      ...getRunMoves(steps),
      { at: AWAY.hop, transform: SQUAT, easing: "ease-out" },
      { at: AWAY.hop + 110, transform: `translateY(${-HOP_HEIGHT}px) ${THIN}`, easing: "ease-in" },
      { at: AWAY.inside, transform: THIN },
    ],
    // Behind the frame of the door he gets round again.
    ".scene-rider-inside": [
      { at: AWAY.inside, transform: `scale(${PASSENGER_SCALE}) ${THIN}`, easing: "ease-out" },
      { at: AWAY.inside + 60, transform: `scale(${PASSENGER_SCALE}) ${SQUAT}` },
      { at: AWAY.doorIsShut, transform: `scale(${PASSENGER_SCALE})` },
    ],
    ".scene-door-leaf": [
      { at: AWAY.doorOpens, transform: "none", easing: "ease-out" },
      { at: AWAY.hop, transform: `scaleX(${FOLDED})` },
      { at: AWAY.inside + 20, transform: `scaleX(${FOLDED})`, easing: "ease-in" },
      { at: AWAY.doorIsShut, transform: "none" },
    ],
    ".scene-door": jump([
      { at: 0, opacity: HIDDEN },
      { at: AWAY.doorOpens, opacity: 1 },
      { at: AWAY.doorIsShut, opacity: HIDDEN },
    ]),
    ".scene-rider-face": [
      { at: AWAY.face, transform: FACE_DOWN, easing: "cubic-bezier(0.2, 1.5, 0.4, 1)" },
      { at: AWAY.face + 140, transform: "none" },
    ],
    ".scene-rider-arm": [
      { at: AWAY.wave, transform: ARM_DOWN, easing: "ease-out" },
      { at: AWAY.wave + 100, transform: ARM_UP, easing: "ease-in-out" },
      ...getWave(AWAY.wave + 200, AWAY.end),
    ],
  },
});

export const getBackPlan = (player, steps = getBackSteps(player)) => ({
  pictures: {
    ".scene-rider-body": [
      { at: 0, picture: null },
      { at: BACK.hop, picture: "hop-out" },
      ...getRunFrames(steps, "back"),
      { at: BACK.brake, picture: "brake" },
      { at: BACK.stands, picture: "stand" },
    ],
    ".scene-rider-inside": [
      { at: 0, picture: null },
      { at: BACK.doorOpens, picture: "hop-out" },
      { at: BACK.hop, picture: null },
    ],
    ".scene-rider-face": [
      { at: 0, picture: "laugh" },
      { at: BACK.doorOpens, picture: null },
    ],
    ".scene-rider-arm": [
      { at: 0, picture: "arm" },
      { at: BACK.doorOpens, picture: null },
    ],
  },
  moves: {
    ".scene-rider": getBackWay(player).map(({ isBrake, ...spot }) =>
      isBrake ? { ...place(spot), easing: "ease-out" } : place(spot),
    ),
    ".scene-rider-shadow": [
      { at: BACK.lands - 70, opacity: 0, transform: "scale(0.6)" },
      { at: BACK.lands - 1, opacity: 1, transform: "none" },
      ...getShadowMoves(steps),
    ],
    ...getDustMoves("back", getBackDust(player)),
    ".scene-rider-body": [
      { at: BACK.hop, transform: THIN, easing: "ease-out" },
      { at: BACK.hop + 80, transform: `translateY(${-HOP_HEIGHT}px)`, easing: "ease-in" },
      { at: BACK.lands - 1, transform: SQUAT },
      ...getRunMoves(steps),
      { at: BACK.brake, transform: LEAN_BACK, easing: "ease-out" },
      { at: BACK.stands - 20, transform: "rotate(-3deg)", easing: "ease-in-out" },
      ...HEAVE.map(({ after, transform }) => ({
        at: BACK.stands + after,
        transform,
        easing: "ease-in-out",
      })),
    ],
    ".scene-rider-inside": [
      { at: BACK.doorOpens, transform: `scale(${PASSENGER_SCALE}) ${SQUAT}`, easing: "ease-in" },
      { at: BACK.hop, transform: `scale(${PASSENGER_SCALE}) ${THIN}` },
    ],
    ".scene-door-leaf": [
      { at: BACK.doorOpens, transform: "none", easing: "ease-out" },
      { at: BACK.hop, transform: `scaleX(${FOLDED})` },
      { at: BACK.lands + 60, transform: `scaleX(${FOLDED})`, easing: "ease-in" },
      { at: BACK.lands + 220, transform: "none" },
    ],
    ".scene-door": jump([
      { at: 0, opacity: HIDDEN },
      { at: BACK.doorOpens, opacity: 1 },
      { at: BACK.lands + 220, opacity: HIDDEN },
    ]),
    ".scene-rider-face": [
      { at: BACK.faceGone, transform: "none", easing: "ease-in" },
      { at: BACK.doorOpens, transform: FACE_DOWN },
    ],
    ".scene-rider-arm": [
      ...getWave(0, BACK.faceGone - 120),
      { at: BACK.faceGone - 20, transform: ARM_UP, easing: "ease-in" },
      { at: BACK.faceGone + 60, transform: ARM_DOWN },
    ],
  },
});
