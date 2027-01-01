// The motion of the scene, as Web Animations: after a vote, the lever and the turnout, the tram on its route, the
// camera that follows it (camera.js), the dolls and things it hits (kinds.js) and the tears of the
// others. With passengers in the tram, a pull derails it. Before a new dilemma, the tram drives on
// from the last tile to this one, with the camera. After a pull, the last tile lies one step higher,
// so the camera also steps down with the tram (geometry.js).
// The keyframes of each drive are ready before it starts (driveFrames.js). Each part plays from a time worked out
// in timing.js, so the parts stay in step without a check on every frame.
// A rewind plays the drive after a vote backwards, all its parts on one clock.
// Everything moves with transform and opacity only, so the browser can play it off the main
// thread.
import { animateFace } from "../cast/DollPictures.jsx";
import { KINDS } from "../cast/kinds.js";
import { getLineup, getReaction, isDerailed } from "../cast/lineup.js";
import { animateLever } from "../cast/Lever.jsx";
import { animatePlayerGone, animatePull } from "../cast/Player.jsx";
import { animateLeverHit } from "../cast/ThrownLever.jsx";
import { animateBlades } from "../land/Tracks.jsx";
import { animateCrash } from "../tram/Wreck.jsx";
import { STEP_DOWN } from "./camera.js";
import { getDriveAfterVote, getDriveOn } from "./driveFrames.js";
import { swapOpacity } from "./effects.js";
import { getSecondsUntilHit, getStartDelaySeconds, prefersReducedMotion } from "./timing.js";

// The passengers of that round sit down: they go this far down behind their windows, in units.
const SIT_DOWN_MS = 220;
const SIT_DOWN = 60;
// A rewind is a bit faster than the drive, and it never takes longer than this.
const REWIND_SPEED = 1.3;
const LONGEST_REWIND_MS = 2600;
// What an animation shows after its end, it shows before its start when it runs back.
const REVERSED_FILLS = { forwards: "backwards", backwards: "forwards", both: "both" };

// Plays a drive: the tram, its views and the camera. Returns the animations and their timing.
function animateDrive(root, drive, delayMs) {
  const timing = { delay: delayMs, duration: drive.seconds * 1000, easing: "linear", fill: "both" };
  const animations = [
    root.querySelector(".scene-tram-move").animate(drive.move, timing),
    root.animate(drive.camera, timing),
  ];
  drive.views.forEach((viewKeyframes, index) => {
    const view = root.querySelector(`.scene-tram-view[data-view="${index}"]`);
    animations.push(view.animate(viewKeyframes, timing));
  });
  return { animations, timing };
}

// The tram hits everything on the picked track, each item in its own way (kinds.js).
function animateHits(root, lineup, hitTimes) {
  return lineup.items.flatMap((item, index) => {
    const { side } = item;
    const element = root.querySelector(
      `.scene-round .scene-item[data-side="${side}"][data-index="${index}"]`,
    );
    return KINDS[item.kind].animateHit(element, item, hitTimes[index]);
  });
}

// At the first hit, every doll on the other track cries or gets a shock (lineup.js: getReaction).
function animateReaction(root, side, face, hitMs) {
  const dolls = root.querySelectorAll(
    `.scene-round .scene-dolls:not([data-side="${side}"]) .scene-doll-pictures`,
  );
  return [...dolls].flatMap((doll) => animateFace(doll, face, hitMs));
}

// When the tram hits each item of a lineup, in ms from the vote.
export function getHitTimes(side, { place, items }) {
  return items.map((item) => getSecondsUntilHit(side, place, item) * 1000);
}

// Starts the drive after a vote on side ("top" or "bottom") and returns its animations, so the
// caller can cancel them. root: the stage, the element the camera moves. stakes: { top, bottom }.
// With reduced motion, or when the drive is over already (isOver), every part jumps to its end at once.
export function startDrive(root, side, stakes, isOver) {
  const lineup = getLineup(side, stakes[side]);
  const hitTimes = getHitTimes(side, lineup);
  const firstHitMs = Math.min(...hitTimes);
  const hasCrash = isDerailed(stakes, side);
  const drive = getDriveAfterVote(stakes, side);
  const { animations } = animateDrive(root, drive, getStartDelaySeconds(side) * 1000);
  if (side === "bottom") {
    animations.push(...animateLever(root), ...animatePull(root), ...animateBlades(root));
  }
  animations.push(...animateHits(root, lineup, hitTimes));
  if (lineup.place === "lever") {
    animations.push(animatePlayerGone(root, firstHitMs), ...animateLeverHit(root, firstHitMs));
  }
  if (hasCrash) {
    animations.push(
      swapOpacity(root.querySelector(".scene-tram-move"), 0, firstHitMs),
      ...animateCrash(root, firstHitMs),
    );
  }
  animations.push(...animateReaction(root, side, getReaction(lineup), firstHitMs));

  if (isOver || prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// Runs the drive of startDrive back, from where it is now to the moment of the vote. animations: those of the drive.
// Returns how long that takes, in ms.
export function rewindDrive(animations) {
  // They all started together, and each one stands still at its own end. So the furthest one knows the time.
  const drivenMs = Math.max(...animations.map(({ currentTime }) => currentTime));
  const speed = Math.max(REWIND_SPEED, drivenMs / LONGEST_REWIND_MS);
  const startTime = document.timeline.currentTime;
  for (const animation of animations) {
    // The browser drops an animation that is over when a later one covers it. Backwards it shows again.
    animation.persist();
    turnAround(animation, drivenMs);
    animation.playbackRate = speed;
    animation.startTime = startTime;
  }
  return drivenMs / speed;
}

// Turns an animation around: what it did at a time, it does as long before drivenMs.
// Not with reverse() or a speed below 0: Chrome then holds the tram on one spot and lets it jump.
function turnAround({ effect }, drivenMs) {
  const { delay, activeDuration, fill } = effect.getComputedTiming();
  effect.updateTiming({
    direction: "reverse",
    delay: drivenMs - delay - activeDuration,
    fill: REVERSED_FILLS[fill],
  });
}

// Starts the drive on from the round before ({ stakes, pickedSide }): the tram drives from where it
// stopped to its wait before this tile's turnout, and the camera follows. After a crash, a fresh
// tram comes. After a pull the camera steps down with it, and the dolls left on the upper track
// there fade out. The passengers of that round sit down. Returns the animations. With reduced
// motion, or when the drive is over already (isOver), the scene cuts to the end at once.
export function startArrival(root, previousRound, isOver) {
  const { animations, timing } = animateDrive(root, getDriveOn(previousRound), 0);
  animations.push(...sitDown(root), ...animateStepDown(root, previousRound, timing));
  if (isOver || prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// The passengers of the round before sit down when the tram leaves.
function sitDown(root) {
  return [...root.querySelectorAll(".scene-passengers-before .scene-passenger")].map((passenger) =>
    passenger.animate([{ transform: "none" }, { transform: `translateY(${SIT_DOWN}px)` }], {
      duration: SIT_DOWN_MS,
      easing: "ease-in",
      fill: "both",
    }),
  );
}

function animateStepDown(root, { pickedSide }, timing) {
  if (pickedSide !== "bottom") {
    return [];
  }
  const layers = root.querySelectorAll(".scene-drop");
  const leftBehind = root.querySelectorAll('.scene-round-before .scene-dolls[data-side="top"]');
  return [
    ...[...layers].map((layer) => layer.animate(STEP_DOWN.drop, timing)),
    ...[...leftBehind].map((element) => element.animate(STEP_DOWN.fade, timing)),
  ];
}

// How long the drive on from the round before takes, in seconds: the tram rocks in its wait, and
// takes the track of an answer, only after it.
export function getArrivalSeconds(previousRound) {
  if (prefersReducedMotion()) {
    return 0;
  }
  return getDriveOn(previousRound).seconds;
}
