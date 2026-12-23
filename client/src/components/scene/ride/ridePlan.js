// How the player moves on the ride: what shows and what moves, as points in time. A point is a keyframe with its time
// (at, in ms) in place of an offset. The times and the way: rideTimes.js. playRide.js and playAlong.js
// play the points.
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
// The face waits this far under the window, and jumps this high at the hit.
const FACE_DOWN = "translateY(58px)";
const FACE_JUMP = "translateY(-8px)";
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

// A plan says what shows when. pictures: { at, picture }, for the pictures of a group, where a null shows none.
// moves: the points of an element.
// Returns the plans as one. Their points of the same element follow each other in time.
export function joinPlans(...plans) {
  const joined = { pictures: {}, moves: {} };
  for (const plan of plans) {
    for (const part of ["pictures", "moves"]) {
      for (const [selector, points] of Object.entries(plan[part] ?? {})) {
        joined[part][selector] = [...(joined[part][selector] ?? []), ...points];
      }
    }
  }
  return joined;
}

// The same plan, this much later.
function delayPlan({ pictures, moves }, ms) {
  const delay = (part) =>
    Object.fromEntries(
      Object.entries(part).map(([selector, points]) => [
        selector,
        points.map((point) => ({ ...point, at: point.at + ms })),
      ]),
    );
  return { pictures: delay(pictures), moves: delay(moves) };
}

// His face at the window. comesUp: when it pops up. jumps: when he gets a shock. goesDown, isGone: when he leaves the
// window. Each of them only when it happens.
export function getFacePlan(pictures, { comesUp, jumps, goesDown, isGone }) {
  const move = [];
  if (comesUp !== undefined) {
    move.push(
      { at: comesUp, transform: FACE_DOWN, easing: "cubic-bezier(0.2, 1.5, 0.4, 1)" },
      { at: comesUp + 140, transform: "none" },
    );
  }
  if (jumps !== undefined) {
    move.push(
      { at: jumps, transform: "none", easing: "ease-out" },
      { at: jumps + 60, transform: FACE_JUMP, easing: "ease-in" },
      { at: jumps + 160, transform: "none" },
    );
  }
  if (goesDown !== undefined) {
    move.push(
      { at: goesDown, transform: "none", easing: "ease-in" },
      { at: isGone, transform: FACE_DOWN },
    );
  }
  return { pictures: { ".scene-rider-face": pictures }, moves: { ".scene-rider-face": move } };
}

// The run to the tram and into it, until the door is shut. The parameter is the run: see makeRunAway.
export function getGetInPlan({ times, steps, spots, dust }) {
  const hasLook = times.look !== undefined;
  // Until then the painted player with the lever is there.
  const isLater = times.start > 0;
  return {
    pictures: {
      ".scene-rider-body": [
        ...(isLater ? [{ at: 0, picture: null }] : []),
        ...(hasLook ? [{ at: times.look, picture: "look" }] : []),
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
    },
    moves: {
      ".scene-rider": spots.map(place),
      ".scene-rider-shadow": [
        ...jump(isLater ? [{ at: 0, opacity: 0, transform: "none" }] : []),
        ...jump([{ at: times.start, opacity: 1, transform: "none" }]),
        ...getShadowMoves(steps),
        { at: times.hop, opacity: 1, transform: "none" },
        { at: times.hop + 70, opacity: 0, transform: "scale(0.6)" },
      ],
      ...getDustMoves("away", dust),
      ".scene-rider-body": [
        ...(hasLook ? getStartle(times.look) : []),
        { at: times.windUp, transform: "none", easing: "ease-out" },
        { at: times.run - 40, transform: WIND_UP, easing: "ease-in" },
        { at: times.run - 1, transform: SHOOT_OFF },
        ...getRunMoves(steps),
        { at: times.hop, transform: SQUAT, easing: "ease-out" },
        {
          at: times.hop + 110,
          transform: `translateY(${-HOP_HEIGHT}px) ${THIN}`,
          easing: "ease-in",
        },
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
      [PLAYER_GRASS]: jump([
        ...(isLater ? [{ at: 0, clipPath: WHOLE_GRASS }] : []),
        { at: times.start, clipPath: LEVER_GRASS },
      ]),
    },
  };
}

// The way out of the tram and back to the lever, as a plan that starts at startMs. The first parameter is the run: see
// getRunBack.
export function getGetOutPlan({ times, steps, spots, dust }, startMs = 0) {
  const plan = {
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
      [PLAYER_GRASS]: jump([
        { at: 0, clipPath: LEVER_GRASS },
        { at: times.stands, clipPath: WHOLE_GRASS },
      ]),
    },
  };
  return delayPlan(plan, startMs);
}

// The two parts of the ride to the next city, where he waves from the window. run: see getRuns.
export const getAwayPlan = (run) =>
  joinPlans(
    getGetInPlan(run),
    getFacePlan(
      [
        { at: 0, picture: null },
        { at: run.times.face, picture: "smile" },
      ],
      { comesUp: run.times.face },
    ),
    {
      pictures: {
        ".scene-rider-arm": [
          { at: 0, picture: null },
          { at: run.times.face, picture: "arm" },
        ],
      },
      moves: {
        ".scene-rider-arm": [
          { at: run.times.wave, transform: ARM_DOWN, easing: "ease-out" },
          { at: run.times.wave + 100, transform: ARM_UP, easing: "ease-in-out" },
          ...getWave(run.times.wave + 200, run.times.end),
        ],
      },
    },
  );

export const getBackPlan = (run) =>
  joinPlans(
    getFacePlan(
      [
        { at: 0, picture: "laugh" },
        { at: run.times.doorOpens, picture: null },
      ],
      { goesDown: run.times.faceGone, isGone: run.times.doorOpens },
    ),
    {
      pictures: {
        ".scene-rider-arm": [
          { at: 0, picture: "arm" },
          { at: run.times.doorOpens, picture: null },
        ],
      },
      moves: {
        ".scene-rider-arm": [
          ...getWave(0, run.times.faceGone - 120),
          { at: run.times.faceGone - 20, transform: ARM_UP, easing: "ease-in" },
          { at: run.times.faceGone + 60, transform: ARM_DOWN },
        ],
      },
    },
    getGetOutPlan(run),
  );
