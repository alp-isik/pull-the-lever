// The motion of the scene, as Web Animations: after a vote, the lever and the turnout, the tram on its route, the
// camera that follows it (camera.js), the dolls and things it hits (kinds.js) and the tears of the
// others. With passengers in the tram, a pull derails it. Before a new dilemma, the tram drives on
// from the last tile to this one, with the camera. After a pull, the last tile lies one step higher,
// so the camera also steps down with the tram (geometry.js).
// Each part plays from a time worked out in timing.js, so the parts stay in step without a check
// on every frame.
// A rewind plays the drive after a vote backwards, all its parts on one clock.
// Everything moves with transform and opacity only, so the browser can play it off the main
// thread.
import { animateFace } from "../cast/DollPictures.jsx";
import { KINDS } from "../cast/kinds.js";
import { getLineup, getReaction, isDerailed } from "../cast/lineup.js";
import { animateLever, animatePlayerGone } from "../cast/Player.jsx";
import { animateLeverHit } from "../cast/ThrownLever.jsx";
import { DERAIL } from "../geometry.js";
import { animateBlades } from "../land/Tracks.jsx";
import { getShownView, getTramPose, getTramTransform, getViewStyle } from "../tram/tramPose.js";
import { TRAM_VIEWS } from "../tram/tramViews.js";
import { animateCrash } from "../tram/Wreck.jsx";
import { getStaging } from "../useStaging.js";
import {
  DERAIL_CAMERA,
  followDerail,
  followDriveOn,
  followFreshTram,
  followVote,
  getShare,
  makeRideCamera,
  makeStepDown,
} from "./camera.js";
import { swapOpacity } from "./effects.js";
import { getArc } from "./flight.js";
import {
  DERAIL_FLIGHT_SECONDS,
  getDistanceAt,
  getDriveSeconds,
  getLeaveRailsSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "./timing.js";

// A drive is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 90;
// The player at the turnout the tram leaves fades out this fast: he is only at his own turnout.
const FADE_OUT_MS = 250;
// The passengers of that round sit down: they go this far down behind their windows, in units.
const SIT_DOWN_MS = 220;
const SIT_DOWN = 60;
// A derailed tram flies this high above the straight way from the rails to the grass, and its nose
// goes down by this many degrees.
const DERAIL_HOP = 55;
const DERAIL_TURN = 12;
// A rewind is a bit faster than the drive, and it never takes longer than this.
const REWIND_SPEED = 1.3;
const LONGEST_REWIND_MS = 2600;
// What an animation shows after its end, it shows before its start when it runs back.
const REVERSED_FILLS = { forwards: "backwards", backwards: "forwards", both: "both" };

// The poses of a whole drive on a route, each with its time as a share of the drive (offset). There is
// one more pose where the tram changes to its next painted view, so the picture changes at the
// moment that the hits count with (tramPose.js: getTouchDistance).
function getDrivePoses(route) {
  const seconds = getDriveSeconds(route);
  const getPose = (offset) => ({
    ...getTramPose(getStaging().routes[route], getDistanceAt(route, seconds * offset)),
    offset,
  });
  const poses = [getPose(0)];
  for (let step = 1; step <= SAMPLES; step++) {
    const next = getPose(step / SAMPLES);
    const before = poses.at(-1);
    if (getShownView(next) !== getShownView(before)) {
      poses.push(findViewChange(getPose, before, next));
    }
    poses.push(next);
  }
  return poses;
}

// The first pose with another view than the pose before it, to a 1000th of a sample.
function findViewChange(getPose, before, next) {
  let last = before;
  let first = next;
  for (let halving = 0; halving < 10; halving++) {
    const middle = getPose((last.offset + first.offset) / 2);
    if (getShownView(middle) === getShownView(before)) {
      last = middle;
    } else {
      first = middle;
    }
  }
  return first;
}

// The keyframes of one painted view. Where it comes or goes, two keyframes at the same time change
// the opacity at once: the next view takes its place, and the tram never looks see-through.
function getViewKeyframes(poses, index) {
  return poses.flatMap(({ views, offset }, sample) => {
    const keyframe = { ...getViewStyle(views[index]), offset };
    const opacityBefore = poses[Math.max(0, sample - 1)].views[index].opacity;
    if (opacityBefore === keyframe.opacity) {
      return [keyframe];
    }
    return [{ ...keyframe, opacity: opacityBefore }, keyframe];
  });
}

// The keyframes of a drive: the tram's move, the opacity and the turn of each view, and the camera.
// getCamera: the camera's transform at a pose.
function makeDrive(seconds, poses, getCamera) {
  return {
    seconds,
    move: poses.map((pose) => ({ transform: getTramTransform(pose), offset: pose.offset })),
    views: TRAM_VIEWS.map((view, index) => getViewKeyframes(poses, index)),
    camera: poses.map((pose) => ({ transform: getCamera(pose), offset: pose.offset })),
  };
}

function makeDriveAfterVote(route) {
  return makeDrive(getDriveSeconds(route), getDrivePoses(route), followVote);
}

// The drive on to this tile.
function makeDriveOn(route) {
  const way = getStaging().routes[route];
  return makeDrive(getDriveSeconds(route), getDrivePoses(route), (pose) =>
    followDriveOn(pose, way),
  );
}

// The drive after a pull with passengers in the tram: down the turnout as usual, then off the rails,
// nose down, to the grass. There the wreck takes its place (Wreck.jsx).
function makeDerail() {
  const leaveSeconds = getLeaveRailsSeconds();
  const landSeconds = leaveSeconds + DERAIL_FLIGHT_SECONDS;
  const seconds = landSeconds + DERAIL_CAMERA[1];
  const { bottom } = getStaging().routes;
  const leavePose = getTramPose(bottom, getDistanceAt("bottom", leaveSeconds));
  const { land } = DERAIL;
  const poses = Array.from({ length: SAMPLES + 1 }, (_, step) => {
    const offset = step / SAMPLES;
    const time = offset * seconds;
    if (time <= leaveSeconds) {
      return { ...getTramPose(bottom, getDistanceAt("bottom", time)), offset };
    }
    const share = getShare(time, [leaveSeconds, landSeconds]);
    const hop = DERAIL_HOP * getArc(share);
    return {
      ...leavePose,
      x: leavePose.x + (land.x - leavePose.x) * share,
      y: leavePose.y + (land.y - leavePose.y) * share - hop,
      turn: DERAIL_TURN * share,
      offset,
    };
  });
  return makeDrive(seconds, poses, ({ offset }) => followDerail(offset * seconds, landSeconds));
}

// The drive of the next tram after a crash, past the wreck to this tile.
function makeFreshDrive() {
  return makeDrive(getDriveSeconds("fresh"), getDrivePoses("fresh"), followFreshTram);
}

// The drive on to this tile with the player in the tram. Its camera starts before it: see startRideOn.
function makeRideDrive(route) {
  return makeDrive(getDriveSeconds(route), getDrivePoses(route), () => "none");
}

// "top", "bottom" and "derail": the drive after a vote. "on", "onAfterPull" and "fresh": the drive on to the next
// tile, and with the player in the tram "rideOn" and "rideOnAfterPull".
function makeDrives() {
  return {
    top: makeDriveAfterVote("top"),
    bottom: makeDriveAfterVote("bottom"),
    derail: makeDerail(),
    on: makeDriveOn("on"),
    onAfterPull: makeDriveOn("onAfterPull"),
    fresh: makeFreshDrive(),
    rideOn: makeRideDrive("rideOn"),
    rideOnAfterPull: makeRideDrive("rideOnAfterPull"),
  };
}

// Those of each staging, made once.
const madeDrives = {};
function getDrives() {
  const { name } = getStaging();
  madeDrives[name] ??= makeDrives();
  return madeDrives[name];
}
// When the page loads, so the click that starts the drive has less to do.
getDrives();

// Which tram drives on from the round before: the same one, or a fresh one after a crash.
function getDriveOn({ stakes, pickedSide }) {
  if (isDerailed(stakes, pickedSide)) {
    return getDrives().fresh;
  }
  return pickedSide === "bottom" ? getDrives().onAfterPull : getDrives().on;
}

const STEP_DOWN = makeStepDown(SAMPLES);

// Plays a drive: the tram, its views and the camera. Returns the animations and their timing.
function animateDrive(root, drive, delayMs) {
  const { animations, timing } = animateTram(root, drive, delayMs);
  animations.push(root.animate(drive.camera, timing));
  return { animations, timing };
}

function animateTram(root, drive, delayMs) {
  const timing = { delay: delayMs, duration: drive.seconds * 1000, easing: "linear", fill: "both" };
  const animations = [root.querySelector(".scene-tram-move").animate(drive.move, timing)];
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

// Starts the drive after a vote on side ("top" or "bottom") and returns its animations, so the
// caller can cancel them. root: the stage, the element the camera moves. stakes: { top, bottom }.
// handFrame: see animateLever.
// With reduced motion, or when the drive is over already (isOver), every part jumps to its end at once.
export function startDrive(root, side, stakes, { isOver, handFrame }) {
  const lineup = getLineup(side, stakes[side]);
  const hitTimes = lineup.items.map((item) => getSecondsUntilHit(side, lineup.place, item) * 1000);
  const firstHitMs = Math.min(...hitTimes);
  const hasCrash = isDerailed(stakes, side);
  const drive = hasCrash ? getDrives().derail : getDrives()[side];
  const { animations } = animateDrive(root, drive, getStartDelaySeconds(side) * 1000);
  if (side === "bottom") {
    animations.push(...animateLever(root, handFrame), ...animateBlades(root));
  }
  animations.push(...animateHits(root, lineup, hitTimes));
  if (lineup.place === "lever") {
    animations.push(...animatePlayerGone(root, firstHitMs), ...animateLeverHit(root, firstHitMs));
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
// there fade out. The player there fades out too, and its passengers sit down. Returns the animations. With
// reduced motion, or when the drive is over already (isOver), the scene cuts to the end at once.
export function startArrival(root, roundBefore, isOver) {
  const { animations, timing } = animateDrive(root, getDriveOn(roundBefore), 0);
  animations.push(
    ...fadeOut(root, ".scene-round-before .scene-player"),
    ...sitDown(root, 0),
    ...animateStepDown(root, roundBefore, timing),
  );
  if (isOver || prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

function fadeOut(root, selector) {
  const fade = { duration: FADE_OUT_MS, fill: "both" };
  return [...root.querySelectorAll(selector)].map((element) =>
    element.animate([{ opacity: 1 }, { opacity: 0 }], fade),
  );
}

// The passengers of the round before sit down when the tram leaves.
function sitDown(root, leavesMs) {
  return [...root.querySelectorAll(".scene-passengers-before .scene-passenger")].map((passenger) =>
    passenger.animate([{ transform: "none" }, { transform: `translateY(${SIT_DOWN}px)` }], {
      delay: leavesMs,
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
  const leftBehind = root.querySelectorAll(
    '.scene-round-before .scene-dolls[data-side="top"], .scene-plants-before',
  );
  return [
    ...[...layers].map((layer) => layer.animate(STEP_DOWN.drop, timing)),
    ...[...leftBehind].map((element) => element.animate(STEP_DOWN.fade, timing)),
  ];
}

// The route of the drive on with the player in the tram (ride/rideOnPlan.js).
export function getRideRoute(pickedSide) {
  return pickedSide === "bottom" ? "rideOnAfterPull" : "rideOn";
}

// The same as startArrival, when the player rides along: the tram waits for him first, and the camera is on its way
// from the start. times: see getCatchTimes in ride/rideOnPlan.js.
export function startRideOn(root, roundBefore, times) {
  const route = getRideRoute(roundBefore.pickedSide);
  const drive = getDrives()[route];
  const [[startX]] = getStaging().routes[route].points;
  const getTramX = (at) => startX + getDistanceAt(route, Math.max(0, at - times.leaves) / 1000);
  const { animations, timing } = animateTram(root, drive, times.leaves);
  const camera = root.animate(makeRideCamera(times, getTramX, SAMPLES), {
    duration: times.stands,
    fill: "both",
  });
  return [
    ...animations,
    camera,
    ...sitDown(root, times.leaves),
    ...animateStepDown(root, roundBefore, timing),
  ];
}

// How long the drive on from the round before takes, in seconds: the tram rocks in its wait, and
// takes the track of an answer, only after it.
export function getArrivalSeconds(roundBefore) {
  if (prefersReducedMotion()) {
    return 0;
  }
  return getDriveOn(roundBefore).seconds;
}
