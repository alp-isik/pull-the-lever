// Plays the ride (rideTimes.js) as Web Animations. All parts of it run on one clock: each element has one
// animation that is as long as the part, so a hurry only changes the speed of all of them.
import { PASSENGER_SCALE } from "../geometry.js";
import { HIDDEN, PLAYER_FRAMES } from "../pictures/sprites.js";
import { getStaging } from "../useStaging.js";
import { AWAY, BACK, FRAMES_PER_STEP, getAwayWay, getBackWay, getRideTimes } from "./rideTimes.js";
import { getAwaySounds, getBackSounds, stopRideSounds } from "./rideSounds.js";
import { getBackOutPoints, getRollInPoints, getWayOut } from "./tramMoves.js";

// After a second press.
const HURRY_SPEED = 2;
// The first ones belong to a double click.
const DOUBLE_CLICK_MS = 400;

// How he hops: this high, in units of his full size, and how wide and high he gets on the way. The door is
// narrower than he is.
const HOP_HEIGHT = 34;
const SQUAT = "scale(1.1, 0.86)";
const THIN = "scale(0.72, 1.03)";
// He waddles: each step turns him this many degrees to the other side.
const WADDLE = 4.5;
const STARTLE = 9;
// The arm at the window: straight up, before it goes down in there, and its two ends of a wave, in degrees.
const ARM_UP = "translateY(0px) rotate(0deg)";
const ARM_DOWN = "translateY(60px) rotate(0deg)";
const WAVE = [6, 42];
const WAVE_MS = 150;
// The face waits this far under the window.
const FACE_DOWN = "translateY(58px)";
// A folded half of the door is this share of its width.
const FOLDED = 0.2;
// The hand on the lever and back down: the frames of the player, with their times after BACK.lever.
const TOUCH_LEVER = [
  { after: 0, frame: 1 },
  { after: 45, frame: 2 },
  { after: 90, frame: 3 },
  { after: 215, frame: 1 },
  { after: 260, frame: 0 },
];

// ---------- What moves, as points in time ----------
// A point is a keyframe with its time (at, in ms) in place of an offset.

// Jumps from one point to the next.
const jump = (points) => points.map((point) => ({ ...point, easing: "step-end" }));

const place = ({ at, x, y, scale }) => ({
  at,
  transform: `translate(${x}px, ${y}px) scale(${scale})`,
});

// The pictures of a run by their time: two steps go through all of them.
function getRunFrames({ runSteps }, name, from, to) {
  const count = runSteps * FRAMES_PER_STEP;
  return Array.from({ length: count }, (_, frame) => ({
    at: from + ((to - from) * frame) / count,
    picture: `${name}-${(frame % (2 * FRAMES_PER_STEP)) + 1}`,
  }));
}

function getWaddle({ runSteps }, from, to) {
  return Array.from({ length: runSteps }, (_, step) => ({
    at: from + ((to - from) * (step + 0.5)) / runSteps,
    transform: `rotate(${step % 2 === 0 ? WADDLE : -WADDLE}deg)`,
    easing: "ease-in-out",
  }));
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
const getAwayPlan = (player) => ({
  pictures: {
    ".scene-rider-body": [
      { at: 0, picture: "look" },
      ...getRunFrames(player, "away", AWAY.run, AWAY.hop),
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
      { at: AWAY.hop, opacity: 1 },
      { at: AWAY.hop + 70, opacity: 0 },
    ],
    ".scene-rider-body": [
      { at: 0, transform: "none", easing: "ease-out" },
      { at: 50, transform: `translateY(${-STARTLE}px)`, easing: "ease-in" },
      { at: 110, transform: "none" },
      { at: AWAY.run, transform: "none" },
      ...getWaddle(player, AWAY.run, AWAY.hop),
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

const getBackPlan = (player) => ({
  pictures: {
    ".scene-rider-body": [
      { at: 0, picture: null },
      { at: BACK.hop, picture: "hop-out" },
      ...getRunFrames(player, "back", BACK.lands, BACK.lever),
      { at: BACK.lever, picture: null },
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
    ".scene-rider": getBackWay(player).map(place),
    ".scene-rider-shadow": [
      { at: BACK.lands - 70, opacity: 0 },
      { at: BACK.lands, opacity: 1 },
    ],
    ".scene-rider-body": [
      { at: BACK.hop, transform: THIN, easing: "ease-out" },
      { at: BACK.hop + 80, transform: `translateY(${-HOP_HEIGHT}px)`, easing: "ease-in" },
      { at: BACK.lands, transform: SQUAT, easing: "ease-out" },
      ...getWaddle(player, BACK.lands, BACK.lever),
      { at: BACK.lever, transform: "none" },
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

// ---------- The clock ----------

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

// root: the stage. hasRider: see getRideTimes. changePicture: gives the tram out of sight its next city.
// Returns:
// - finished: a promise of true at the end, or of false when the ride was stopped.
// - hurry: the rest goes at double speed. stop: ends it at once, when the scene goes away.
// - clear: takes the last positions away, when the page has no rider any more.
export function playRide(root, { hasRider, changePicture }) {
  const times = getRideTimes(hasRider);
  const { player } = getStaging();
  const tram = root.querySelector(".scene-tram");
  const wayOut = getWayOut(tram);
  const startTime = performance.now();
  let speed = 1;
  let running = [];

  function animate(element, points, length) {
    const animation = element.animate(toKeyframes(points, length), {
      duration: length,
      fill: "both",
    });
    animation.playbackRate = speed;
    running.push(animation);
  }

  // Runs play at a time of the part. A timer would not follow a hurry.
  function playAt(at, play) {
    const clock = root.animate(null, { duration: at });
    clock.playbackRate = speed;
    running.push(clock);
    // A ride that stops never gets there.
    clock.finished.then(play, () => {});
  }

  function showPictures(plan, length) {
    for (const [selector, points] of Object.entries(plan)) {
      for (const picture of root.querySelectorAll(`${selector} .scene-ride-picture`)) {
        const shown = points.map(({ at, picture: name }) => ({
          at,
          opacity: name === picture.dataset.picture ? 1 : HIDDEN,
        }));
        animate(picture, jump(shown), length);
      }
    }
  }

  function movePlan(plan, length) {
    for (const [selector, points] of Object.entries(plan)) {
      for (const element of root.querySelectorAll(selector)) {
        animate(element, points, length);
      }
    }
  }

  // The player with the lever is one painted picture. During the ride the lever stands alone, and at the end
  // the player takes the grip once and lets it go. frames: { at, frame }, where a null shows the lever alone.
  function showAtLever(frames, length) {
    const pictures = root.querySelectorAll(".scene-round .scene-player-frame");
    PLAYER_FRAMES.forEach((_, index) => {
      const shown = frames.map(({ at, frame }) => ({ at, opacity: frame === index ? 1 : HIDDEN }));
      animate(pictures[index], jump(shown), length);
    });
    const alone = frames.map(({ at, frame }) => ({ at, opacity: frame === null ? 1 : HIDDEN }));
    animate(root.querySelector(".scene-ride-lever"), jump(alone), length);
    const shadow = frames.map(({ at, frame }) => ({ at, opacity: frame === null ? 0 : 1 }));
    animate(root.querySelector(".scene-round .scene-player > ellipse"), jump(shadow), length);
  }

  async function playPart({ plan, length, leverFrames, tramPoints, sounds }) {
    const before = running;
    running = [];
    animate(tram, tramPoints, length);
    if (hasRider) {
      showPictures(plan.pictures, length);
      movePlan(plan.moves, length);
      showAtLever(leverFrames, length);
    }
    sounds.forEach(({ at, play }) => playAt(at, play));
    const [clock] = running;
    before.forEach((animation) => animation.cancel());
    await clock.finished;
  }

  async function play() {
    stopRocking(tram);
    const { away, back } = times;
    await playPart({
      plan: getAwayPlan(player),
      length: away.end,
      leverFrames: [{ at: 0, frame: null }],
      tramPoints: getBackOutPoints(wayOut, away),
      sounds: getAwaySounds(hasRider, player),
    });
    changePicture();
    await playPart({
      plan: getBackPlan(player),
      length: back.end,
      leverFrames: [
        { at: 0, frame: null },
        ...TOUCH_LEVER.map(({ after, frame }) => ({ at: BACK.lever + after, frame })),
      ],
      tramPoints: getRollInPoints(wayOut),
      sounds: getBackSounds(hasRider, player),
    });
    return true;
  }

  function clear() {
    running.forEach((animation) => animation.cancel());
  }

  return {
    // A stop cancels the animations, and their promises fail.
    finished: play().catch((error) => {
      if (error.name !== "AbortError") {
        throw error;
      }
      return false;
    }),
    hurry() {
      if (performance.now() - startTime > DOUBLE_CLICK_MS) {
        speed = HURRY_SPEED;
        running.forEach((animation) => animation.updatePlaybackRate(speed));
      }
    },
    stop() {
      clear();
      stopRideSounds();
    },
    clear,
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
