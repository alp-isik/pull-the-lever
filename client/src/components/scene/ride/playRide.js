// Plays the ride (rideTimes.js, ridePlan.js) as Web Animations. All parts of it run on one clock: each element has one
// animation that is as long as the part, so a hurry only changes the speed of all of them.
import { HIDDEN, PLAYER_FRAMES } from "../pictures/sprites.js";
import { getStaging } from "../useStaging.js";
import { getAwayPlan, getBackPlan, jump } from "./ridePlan.js";
import { BACK, getRideTimes } from "./rideTimes.js";
import { getAwaySounds, getBackSounds, stopRideSounds } from "./rideSounds.js";
import { getBackOutPoints, getRollInPoints, getWayOut } from "./tramMoves.js";

// After a second press.
const HURRY_SPEED = 2;
// The first ones belong to a double click.
const DOUBLE_CLICK_MS = 400;

// The hand on the lever and back down: the frames of the player, with their times after BACK.lever.
const TOUCH_LEVER = [
  { after: 0, frame: 2 },
  { after: 25, frame: 3 },
  { after: 125, frame: 1 },
  { after: 155, frame: 0 },
];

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
