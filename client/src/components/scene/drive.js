// The motion of the scene, as Web Animations: after a vote, the lever, the tram on its route, the
// camera that follows it, the dolls and things it hits (kinds.js) and the tears of the others. With
// passengers in the tram, a pull derails it. Before a new dilemma, the tram drives on from the last
// tile to this one, with the camera. After a pull, the last tile lies one step higher, so the camera
// also steps down with the tram (geometry.js).
// Each part plays from a time worked out in timing.js, so the parts stay in step without a check
// on every frame.
// Everything moves with transform and opacity only, so the browser can play it off the main
// thread.
import { swapOpacity } from "./effects.js";
import {
  CAMERA_AFTER_X,
  CAMERA_DERAIL_X,
  CAMERA_WAIT_X,
  DERAIL,
  PLAYER_END_X,
  ROUTES,
  SCENE_HEIGHT,
  STAGE,
  STEP,
  TILE_WIDTH,
  WHOLE_ROUND,
} from "./geometry.js";
import { KINDS } from "./kinds.js";
import { getLineup, getReaction } from "./lineup.js";
import { animateLever, animateLeverLeftAlone } from "./Player.jsx";
import { animateHandsUp } from "./StandingDoll.jsx";
import {
  DERAIL_FLIGHT_SECONDS,
  getDistanceAt,
  getDriveSeconds,
  getLeaveRailsSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "./timing.js";
import { getShownView, getTramPose, TRAM_VIEWS } from "./tram-pose.js";
import { animateCrash } from "./Wreck.jsx";

// A drive is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 90;
// The player at the switch the tram leaves, and the passengers of that round, fade out this fast:
// they are only at their own switch.
const FADE_OUT_MS = 250;
// While the tram drives from the first of these x to the second, the camera moves from its wait
// to its place after the drive.
const CAMERA_FOLLOW = [930, 1530];
// On the drive on after a pull, the camera steps down in this part of the drive (shares of its
// time), and the dolls left on the upper track of the last tile fade out in this part of the
// step, before they would stand on the far hills.
const STEP_PART = [0.2, 1];
const FADE_PART = [0.05, 0.35];
// A derailed tram flies this high above the straight way from the rails to the grass, and its nose
// goes down by this many degrees.
const DERAIL_HOP = 55;
const DERAIL_TURN = 12;
// The camera moves to the crash from this many seconds before the tram lands until this many after.
const DERAIL_CAMERA = [0.5, 0.9];
// The next tram after a crash comes from out of sight. The camera waits for it, and moves to the
// next switch in this part of the drive (shares of its time).
const FRESH_CAMERA_PART = [0.12, 0.95];

// turn: how far the whole tram turns in the air, in degrees.
export function getTramTransform({ x, y, turn = 0 }) {
  return `translate(${x}px, ${y}px) rotate(${turn}deg)`;
}

// The style of one painted view in a pose, also as a keyframe.
export function getViewStyle({ opacity, tilt, shift }) {
  return { opacity, transform: `translateX(${shift}px) rotate(${tilt}deg)` };
}

// Where the camera stands after a drive, as a CSS length from x 0. A window that is wide enough
// shows the whole round. In a narrower one the camera stands at cameraX, or further right when the
// left edge would cut through the player. The big factor makes a switch between the two.
function getRest(cameraX) {
  const past = `max(${cameraX} * var(--unit), ${PLAYER_END_X} * var(--unit) + 50cqw)`;
  const missingWidth = `${WHOLE_ROUND.width} * var(--unit) - 100cqw`;
  return `clamp(${WHOLE_ROUND.middleX} * var(--unit), (${missingWidth}) * 1000, ${past})`;
}

// The camera's two rests, as CSS variables for the scene's window.
export const CAMERA_RESTS = {
  "--camera-after": getRest(CAMERA_AFTER_X),
  "--camera-derail": getRest(CAMERA_DERAIL_X),
};

// The stage's left edge sits in the middle of the window. The camera stands at cameraX units, plus
// this share (restShare) of a rest, the name of one of CAMERA_RESTS.
export function getCameraTransform(cameraX, restShare = 0, rest = "--camera-after") {
  const x = STAGE.left - cameraX;
  return `translateX(calc(${x} * var(--unit) - ${restShare} * var(${rest})))`;
}

// The ground and the sprites move up when the camera looks lower (cameraY grows). The far layer
// does not move up and down. A percent of the layer's own height, like the camera's x.
export function getDropTransform(cameraY) {
  return `translateY(${(-cameraY / SCENE_HEIGHT) * 100}%)`;
}

function smoothStep(value) {
  const share = Math.min(1, Math.max(0, value));
  return share * share * (3 - 2 * share);
}

function getShare(value, [from, to]) {
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
}

// The camera on its way from its wait to a rest (CAMERA_RESTS). share: 0 is the wait, 1 the rest.
function moveToRest(share, rest) {
  return getCameraTransform(CAMERA_WAIT_X * (1 - share), share, rest);
}

// The camera on its way from a rest in the tile before to its wait in this tile. share: 0 is the
// rest, 1 the wait.
function moveFromRest(share, rest) {
  return getCameraTransform(CAMERA_WAIT_X * share - TILE_WIDTH * (1 - share), 1 - share, rest);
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
  return makeDrive(getDriveSeconds(route), getDrivePoses(route), ({ x }) =>
    moveToRest(smoothStep(getShare(x, CAMERA_FOLLOW)), "--camera-after"),
  );
}

// The drive on to this tile. The camera starts where the drive after the vote left it, keeps the
// same distance to the tram, and that distance moves smoothly to the one of this tile's wait.
function makeDriveOn() {
  const { points } = ROUTES.on;
  // Where the tram stopped, in the coordinates of the tile before.
  const stopX = points[0][0] + TILE_WIDTH;
  const endLead = CAMERA_WAIT_X - points.at(-1)[0];
  return makeDrive(getDriveSeconds("on"), getDrivePoses("on"), ({ x, offset }) => {
    const share = smoothStep(offset);
    return getCameraTransform(x + endLead * share - stopX * (1 - share), 1 - share);
  });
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
    const hop = DERAIL_HOP * 4 * share * (1 - share);
    return {
      ...leavePose,
      x: leavePose.x + (land.x - leavePose.x) * share,
      y: leavePose.y + (land.y - leavePose.y) * share - hop,
      turn: DERAIL_TURN * share,
      offset,
    };
  });
  const cameraTimes = [landSeconds - DERAIL_CAMERA[0], seconds];
  return makeDrive(seconds, poses, ({ offset }) =>
    moveToRest(smoothStep(getShare(offset * seconds, cameraTimes)), "--camera-derail"),
  );
}

// The drive of the next tram after a crash, past the wreck to this tile.
function makeFreshDrive() {
  return makeDrive(getDriveSeconds("fresh"), getDrivePoses("fresh"), ({ offset }) =>
    moveFromRest(smoothStep(getShare(offset, FRESH_CAMERA_PART)), "--camera-derail"),
  );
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

// The camera's step down on the drive on after a pull: keyframes for the layers that move up and
// down, and for the dolls left on the upper track of the last tile.
function makeStepDown() {
  const offsets = Array.from({ length: SAMPLES + 1 }, (_, step) => step / SAMPLES);
  const shares = offsets.map((offset) => smoothStep(getShare(offset, STEP_PART)));
  return {
    drop: offsets.map((offset, index) => ({
      transform: getDropTransform(-STEP * (1 - shares[index])),
      offset,
    })),
    fade: offsets.map((offset, index) => ({
      opacity: 1 - getShare(shares[index], FADE_PART),
      offset,
    })),
  };
}
const STEP_DOWN = makeStepDown();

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

// At the first hit, every doll left standing raises its hands, and cries or gets a shock
// (lineup.js: getReaction).
function animateReaction(root, side, face, hitMs) {
  const dolls = root.querySelectorAll(
    `.scene-round .scene-dolls:not([data-side="${side}"]) .scene-standing`,
  );
  return [...dolls].flatMap((doll) => animateHandsUp(doll, face, hitMs));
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
    animations.push(...animateLever(root));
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
// stopped to its wait before this tile's switch, and the camera follows. After a crash, a fresh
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
    animations.push(
      root
        .querySelector('.scene-round-before .scene-dolls[data-side="top"]')
        .animate(STEP_DOWN.fade, timing),
    );
  }
  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// How long the drive on from the round before takes, in seconds: the tram rocks in its wait, and
// takes the track of an answer, only after it.
export function getArrivalSeconds(roundBefore) {
  if (prefersReducedMotion()) {
    return 0;
  }
  return getDriveOn(roundBefore).seconds;
}
