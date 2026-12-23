// How the player moves on the ride: what shows and what moves, as points in time. A point is a keyframe with its time
// (at, in ms) in place of an offset. The times and the way: rideTimes.js. playRide.js plays the points.
import { LEVER_GRASS, PASSENGER_SCALE, WHOLE_GRASS } from "../geometry.js";
import { HIDDEN } from "../pictures/sprites.js";
import { FRAMES_PER_STEP, STEP_FRAMES } from "./rideTimes.js";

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
// Along the track his steps are leaps, so there it is less, and he leans into the run all the time, in degrees.
const ALONG_CARRY = 0.2;
const ALONG_LEAN = 14;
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

// A picture gets ready to show while this many others are before it. Only these are HIDDEN and not at 0: all of them
// lie on one spot, and together they would show as a ghost.
const READY_PICTURES = 2;

// When a picture shows. points: { at, picture } of all that lie on its spot. name: the one of this picture.
export function getPictureOpacity(points, name) {
  return points.map(({ at, picture }, index) => {
    if (picture === name) {
      return { at, opacity: 1 };
    }
    const next = points.slice(index + 1, index + 1 + READY_PICTURES);
    return { at, opacity: next.some((point) => point.picture === name) ? HIDDEN : 0 };
  });
}

const PLAYER_GRASS = ".scene-round .scene-player-grass";

const place = ({ at, x, y, scale }) => ({
  at,
  transform: `translate(${x}px, ${y}px) scale(${scale})`,
});

// The pictures of a run by their time. The first one is him in the air, the last of the two steps before.
function getRunFrames(steps) {
  const count = 2 * FRAMES_PER_STEP;
  return steps.flatMap(({ at, end, frames }, step) =>
    STEP_FRAMES.map(({ from, frame }) => ({
      at: at + (end - at) * from,
      picture: `${frames}-${((step * FRAMES_PER_STEP + frame + count - 1) % count) + 1}`,
    })),
  );
}

// How his body moves over his shoes: up and down through the air, and forward over the shoe that stands. Both turn
// around the shoes, so those stay on their spot.
function getRunMoves(steps) {
  return steps.flatMap(({ at, lands, end, from, to, frames }) => {
    const isAlong = frames === "along";
    const carried = isAlong ? ALONG_CARRY : CARRY;
    const runLean = isAlong ? -ALONG_LEAN : 0;
    const carry = (share) => {
      const x = ((to.x - from.x) / to.scale) * carried * share;
      const y = ((to.y - from.y) / to.scale) * carried * share;
      const lean = runLean - (Math.atan(x / BODY_HEIGHT) * 180) / Math.PI;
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

const getStartle = (at) => [
  { at, transform: "none", easing: "ease-out" },
  { at: at + 45, transform: `translateY(${-STARTLE}px)`, easing: "ease-in" },
];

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
// moves: the points of an element. The parameter is the run: see makeRunAway and getRunBack.
export const getAwayPlan = ({ times, steps, spots, dust }) => ({
  pictures: {
    ".scene-rider-body": [
      ...(times.look === undefined ? [] : [{ at: times.look, picture: "look" }]),
      { at: times.windUp, picture: "wind-up" },
      ...getRunFrames(steps),
      { at: times.hop, picture: "hop-in" },
      { at: times.inside, picture: null },
    ],
    ".scene-rider-inside": [
      { at: 0, picture: null },
      { at: times.inside, picture: "hop-in" },
      { at: times.doorIsShut, picture: null },
    ],
    ".scene-rider-face": [
      { at: 0, picture: null },
      { at: times.face, picture: "smile" },
    ],
    ".scene-rider-arm": [
      { at: 0, picture: null },
      { at: times.face, picture: "arm" },
    ],
  },
  moves: {
    ".scene-rider": spots.map(place),
    ".scene-rider-shadow": [
      ...getShadowMoves(steps),
      { at: times.hop, opacity: 1, transform: "none" },
      { at: times.hop + 70, opacity: 0, transform: "scale(0.6)" },
    ],
    ...getDustMoves("away", dust),
    ".scene-rider-body": [
      ...(times.look === undefined ? [] : getStartle(times.look)),
      { at: times.windUp, transform: "none", easing: "ease-out" },
      { at: times.run - 40, transform: WIND_UP, easing: "ease-in" },
      { at: times.run - 1, transform: SHOOT_OFF },
      ...getRunMoves(steps),
      { at: times.hop, transform: SQUAT, easing: "ease-out" },
      { at: times.hop + 110, transform: `translateY(${-HOP_HEIGHT}px) ${THIN}`, easing: "ease-in" },
      { at: times.inside, transform: THIN },
    ],
    // Behind the frame of the door he gets round again.
    ".scene-rider-inside": [
      { at: times.inside, transform: `scale(${PASSENGER_SCALE}) ${THIN}`, easing: "ease-out" },
      { at: times.inside + 60, transform: `scale(${PASSENGER_SCALE}) ${SQUAT}` },
      { at: times.doorIsShut, transform: `scale(${PASSENGER_SCALE})` },
    ],
    ".scene-door-leaf": [
      { at: times.doorOpens, transform: "none", easing: "ease-out" },
      { at: times.hop, transform: `scaleX(${FOLDED})` },
      { at: times.inside + 20, transform: `scaleX(${FOLDED})`, easing: "ease-in" },
      { at: times.doorIsShut, transform: "none" },
    ],
    ".scene-door": jump([
      { at: 0, opacity: HIDDEN },
      { at: times.doorOpens, opacity: 1 },
      { at: times.doorIsShut, opacity: HIDDEN },
    ]),
    ".scene-rider-face": [
      { at: times.face, transform: FACE_DOWN, easing: "cubic-bezier(0.2, 1.5, 0.4, 1)" },
      { at: times.face + 140, transform: "none" },
    ],
    ".scene-rider-arm": [
      { at: times.wave, transform: ARM_DOWN, easing: "ease-out" },
      { at: times.wave + 100, transform: ARM_UP, easing: "ease-in-out" },
      ...getWave(times.wave + 200, times.end),
    ],
    [PLAYER_GRASS]: jump([{ at: 0, clipPath: LEVER_GRASS }]),
  },
});

export const getBackPlan = ({ times, steps, spots, dust }) => ({
  pictures: {
    ".scene-rider-body": [
      { at: 0, picture: null },
      { at: times.hop, picture: "hop-out" },
      ...getRunFrames(steps),
      { at: times.brake, picture: "brake" },
      { at: times.stands, picture: "stand" },
    ],
    ".scene-rider-inside": [
      { at: 0, picture: null },
      { at: times.doorOpens, picture: "hop-out" },
      { at: times.hop, picture: null },
    ],
    ".scene-rider-face": [
      { at: 0, picture: "laugh" },
      { at: times.doorOpens, picture: null },
    ],
    ".scene-rider-arm": [
      { at: 0, picture: "arm" },
      { at: times.doorOpens, picture: null },
    ],
  },
  moves: {
    ".scene-rider": spots.map(({ isBrake, ...spot }) =>
      isBrake ? { ...place(spot), easing: "ease-out" } : place(spot),
    ),
    ".scene-rider-shadow": [
      { at: times.lands - 70, opacity: 0, transform: "scale(0.6)" },
      { at: times.lands - 1, opacity: 1, transform: "none" },
      ...getShadowMoves(steps),
    ],
    ...getDustMoves("back", dust),
    ".scene-rider-body": [
      { at: times.hop, transform: THIN, easing: "ease-out" },
      { at: times.hop + 80, transform: `translateY(${-HOP_HEIGHT}px)`, easing: "ease-in" },
      { at: times.lands - 1, transform: SQUAT },
      ...getRunMoves(steps),
      { at: times.brake, transform: LEAN_BACK, easing: "ease-out" },
      { at: times.stands - 20, transform: "rotate(-3deg)", easing: "ease-in-out" },
      ...HEAVE.map(({ after, transform }) => ({
        at: times.stands + after,
        transform,
        easing: "ease-in-out",
      })),
    ],
    ".scene-rider-inside": [
      { at: times.doorOpens, transform: `scale(${PASSENGER_SCALE}) ${SQUAT}`, easing: "ease-in" },
      { at: times.hop, transform: `scale(${PASSENGER_SCALE}) ${THIN}` },
    ],
    ".scene-door-leaf": [
      { at: times.doorOpens, transform: "none", easing: "ease-out" },
      { at: times.hop, transform: `scaleX(${FOLDED})` },
      { at: times.lands + 60, transform: `scaleX(${FOLDED})`, easing: "ease-in" },
      { at: times.lands + 220, transform: "none" },
    ],
    ".scene-door": jump([
      { at: 0, opacity: HIDDEN },
      { at: times.doorOpens, opacity: 1 },
      { at: times.lands + 220, opacity: HIDDEN },
    ]),
    ".scene-rider-face": [
      { at: times.faceGone, transform: "none", easing: "ease-in" },
      { at: times.doorOpens, transform: FACE_DOWN },
    ],
    ".scene-rider-arm": [
      ...getWave(0, times.faceGone - 120),
      { at: times.faceGone - 20, transform: ARM_UP, easing: "ease-in" },
      { at: times.faceGone + 60, transform: ARM_DOWN },
    ],
    [PLAYER_GRASS]: jump([
      { at: 0, clipPath: LEVER_GRASS },
      { at: times.stands, clipPath: WHOLE_GRASS },
    ]),
  },
});
