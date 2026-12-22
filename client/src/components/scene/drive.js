// The motion of the scene, as Web Animations: after a vote, the lever and the turnout, the tram on its route, the
// camera that follows it (camera.js), the dolls and things it hits (kinds.js) and the tears of the
// others. With passengers in the tram, a pull derails it. Before a new dilemma, the tram drives on
// from the last tile to this one, with the camera. After a pull, the last tile lies one step higher,
// so the camera also steps down with the tram (geometry.js).
// Each part plays from a time worked out in timing.js, so the parts stay in step without a check
// on every frame.
// Everything moves with transform and opacity only, so the browser can play it off the main
// thread.
import {
  DERAIL_CAMERA,
  followDerail,
  followDriveOn,
  followFreshTram,
  followVote,
  getShare,
  makeStepDown,
} from "./camera.js";
import { animateFace } from "./DollPictures.jsx";
import { swapOpacity } from "./effects.js";
import { getArc } from "./flight.js";
import { DERAIL } from "./geometry.js";
import { KINDS } from "./kinds.js";
import { getLineup, getReaction } from "./lineup.js";
import { animateLever, animateLeverLeftAlone } from "./Player.jsx";
import { animateBlades } from "./Tracks.jsx";
import {
  DERAIL_FLIGHT_SECONDS,
  getDistanceAt,
  getDriveSeconds,
  getLeaveRailsSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "./timing.js";
import { getShownView, getTramPose, getViewLayout, TRAM_VIEWS } from "./tram-pose.js";
import { animateCrash } from "./Wreck.jsx";

// A drive is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 90;
// The player at the turnout the tram leaves, and the passengers of that round, fade out this fast:
// they are only at their own turnout.
const FADE_OUT_MS = 250;
// A derailed tram flies this high above the straight way from the rails to the grass, and its nose
// goes down by this many degrees.
const DERAIL_HOP = 55;
const DERAIL_TURN = 12;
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

// turn: how far the whole tram turns in the air, in degrees.
export function getTramTransform({ x, y, turn = 0 }) {
  return `translate(${x}px, ${y}px) rotate(${turn}deg)`;
}

// The style of one painted view in a pose, also as a keyframe.
export function getViewStyle({ opacity, tilt, shift }) {
  return { opacity, transform: `translateX(${shift}px) rotate(${tilt}deg)` };
}

// The poses of a whole drive on a route, each with its time as a share of the drive (offset). There is
// one more pose where the tram changes to its next painted view, so the picture changes at the
// moment that the hits count with (tram-pose.js: getTouchDistance).
function getDrivePoses(route) {
  const seconds = getDriveSeconds(route);
  const getPose = (offset) => ({
    ...getTramPose(route, getDistanceAt(route, seconds * offset)),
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
function makeDriveOn() {
  return makeDrive(getDriveSeconds("on"), getDrivePoses("on"), followDriveOn);
}

// The drive after a pull with passengers in the tram: down the turnout as usual, then off the rails,
// nose down, to the grass. There the wreck takes its place (Wreck.jsx).
function makeDerail() {
  const leaveSeconds = getLeaveRailsSeconds();
  const landSeconds = leaveSeconds + DERAIL_FLIGHT_SECONDS;
  const seconds = landSeconds + DERAIL_CAMERA[1];
  const leavePose = getTramPose("bottom", getDistanceAt("bottom", leaveSeconds));
  const { land } = DERAIL;
  const poses = Array.from({ length: SAMPLES + 1 }, (_, step) => {
    const offset = step / SAMPLES;
    const time = offset * seconds;
    if (time <= leaveSeconds) {
      return { ...getTramPose("bottom", getDistanceAt("bottom", time)), offset };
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

// Made once, when the page loads, so the click that starts the drive has less to do. "top",
// "bottom" and "derail": the drive after a vote. "on" and "fresh": the drive on to the next tile.
const DRIVES = {
  top: makeDriveAfterVote("top"),
  bottom: makeDriveAfterVote("bottom"),
  derail: makeDerail(),
  on: makeDriveOn(),
  fresh: makeFreshDrive(),
};

// True when a pull derails the tram: there are passengers in it (cast.js: getPlace).
// stakes: { top, bottom }, pickedSide: the answer, or null.
export function isDerailed(stakes, pickedSide) {
  return pickedSide === "bottom" && getLineup("bottom", stakes.bottom).place === "tram";
}

// Which tram drives on from the round before: the same one, or a fresh one after a crash.
function getDriveOn({ stakes, pickedSide }) {
  if (isDerailed(stakes, pickedSide)) {
    return DRIVES.fresh;
  }
  return DRIVES.on;
}

const STEP_DOWN = makeStepDown(SAMPLES);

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

// Starts the drive after a vote on side ("top" or "bottom") and returns its animations, so the
// caller can cancel them. root: the stage, the element the camera moves. stakes: { top, bottom }.
// With reduced motion, every part jumps to its end at once.
export function startDrive(root, side, stakes) {
  const lineup = getLineup(side, stakes[side]);
  const hitTimes = lineup.items.map((item) => getSecondsUntilHit(side, lineup.place, item) * 1000);
  const firstHitMs = Math.min(...hitTimes);
  const hasCrash = isDerailed(stakes, side);
  const drive = hasCrash ? DRIVES.derail : DRIVES[side];
  const { animations } = animateDrive(root, drive, getStartDelaySeconds(side) * 1000);
  if (side === "bottom") {
    animations.push(...animateLever(root), ...animateBlades(root));
  }
  animations.push(...animateHits(root, lineup, hitTimes));
  if (lineup.place === "lever") {
    animations.push(...animateLeverLeftAlone(root, firstHitMs));
  }
  if (hasCrash) {
    animations.push(
      swapOpacity(root.querySelector(".scene-tram-move"), 0, firstHitMs),
      ...animateCrash(root, firstHitMs),
    );
  }
  animations.push(...animateReaction(root, side, getReaction(lineup), firstHitMs));

  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// Starts the drive on from the round before ({ stakes, pickedSide }): the tram drives from where it
// stopped to its wait before this tile's turnout, and the camera follows. After a crash, a fresh
// tram comes. After a pull the camera steps down with it, and the dolls left on the upper track
// there fade out. The player there and its passengers fade out too. Returns the animations. With
// reduced motion, the scene cuts to the end at once.
export function startArrival(root, roundBefore) {
  const { animations, timing } = animateDrive(root, getDriveOn(roundBefore), 0);
  root
    .querySelectorAll(".scene-round-before .scene-player, .scene-passengers-before")
    .forEach((element) => {
      const fade = { duration: FADE_OUT_MS, fill: "both" };
      animations.push(element.animate([{ opacity: 1 }, { opacity: 0 }], fade));
    });
  if (roundBefore.pickedSide === "bottom") {
    root.querySelectorAll(".scene-drop").forEach((layer) => {
      animations.push(layer.animate(STEP_DOWN.drop, timing));
    });
    root
      .querySelectorAll('.scene-round-before .scene-dolls[data-side="top"], .scene-plants-before')
      .forEach((element) => animations.push(element.animate(STEP_DOWN.fade, timing)));
  }
  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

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

// How long the drive on from the round before takes, in seconds: the tram rocks in its wait, and
// takes the track of an answer, only after it.
export function getArrivalSeconds(roundBefore) {
  if (prefersReducedMotion()) {
    return 0;
  }
  return getDriveOn(roundBefore).seconds;
}
