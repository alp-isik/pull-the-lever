// The motion of the scene, as Web Animations: after a vote, the lever, the tram on its route, the
// camera that follows it, the dolls it knocks off the track and the tears of the others. Before a
// new dilemma, the tram drives on from the last tile to this one, with the camera. After a pull,
// the last tile lies one step higher, so the camera also steps down with the tram (geometry.js).
// Each part plays from a time worked out in timing.js, so the parts stay in step without a check
// on every frame.
// Everything moves with transform and opacity only, so the browser can play it off the main
// thread.
import {
  CAMERA_AFTER_X,
  CAMERA_WAIT_X,
  getDollX,
  ROUTES,
  SCENE_HEIGHT,
  STAGE,
  STEP,
  TILE_WIDTH,
} from "./geometry.js";
import { getFlightKeyframes } from "./flight.js";
import {
  getDistanceAt,
  getDriveSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "./timing.js";
import { getTramPose, TRAM_VIEWS } from "./tram-pose.js";

// A drive is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 90;
// The lever's 4 painted frames play this fast, one after the other.
const LEVER_FRAME_MS = 70;
const LEVER_MS = 3 * LEVER_FRAME_MS;
const FLIGHT_MS = 650;
// When a hit doll lies still, its dead doll shows on top of it this fast, and then it is gone.
const SWAP_MS = 80;
const BLOOD_MS = 260;
// The player at the switch the tram leaves fades out this fast: the player is only at the
// current switch.
const PLAYER_FADE_MS = 250;
// While the tram drives from the first of these x to the second, the camera moves from its wait
// to its place after the drive.
const CAMERA_FOLLOW = [1000, 1600];
// On the drive on after a pull, the camera steps down in this part of the drive (shares of its
// time), and the dolls left on the upper track of the last tile fade out in this part of the
// step, before they would stand on the far hills.
const STEP_PART = [0.2, 1];
const FADE_PART = [0.05, 0.35];
// A part that is hidden, but not fully: the browser skips a part with opacity 0 when it paints,
// so it would decode its image only when it shows, and that frame would be slow. index.css hides
// the dolls' other faces with the same value.
export const HIDDEN = 0.004;

export function getTramTransform(pose) {
  return `translate(${pose.x}px, ${pose.y}px) rotate(${pose.tilt}deg)`;
}

// The stage's left edge sits in the middle of the window. A percent of the stage's own width
// keeps the move the same on every screen size.
export function getCameraTransform(cameraX) {
  return `translateX(${(-(cameraX - STAGE.left) / STAGE.width) * 100}%)`;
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

// Where the camera is while the tram is at tramX on a drive after a vote.
function getFollowCameraX(tramX) {
  const share = smoothStep((tramX - CAMERA_FOLLOW[0]) / (CAMERA_FOLLOW[1] - CAMERA_FOLLOW[0]));
  return CAMERA_WAIT_X + (CAMERA_AFTER_X - CAMERA_WAIT_X) * share;
}

// The tram's poses along a whole route, each with its time as a share of the drive (offset),
// and the time of the drive in seconds.
function getDrivePoses(route) {
  const length = ROUTES[route].length;
  const seconds = getDriveSeconds(length);
  const poses = [];
  for (let step = 0; step <= SAMPLES; step++) {
    const offset = step / SAMPLES;
    const pose = getTramPose(route, getDistanceAt(length, seconds * offset));
    poses.push({ ...pose, offset });
  }
  return { poses, seconds };
}

// The keyframes of a drive: the tram's move, each view's opacity, and the camera.
// getCameraX: where the camera is at a pose.
function makeDrive(route, getCameraX) {
  const { poses, seconds } = getDrivePoses(route);
  return {
    seconds,
    move: poses.map((pose) => ({ transform: getTramTransform(pose), offset: pose.offset })),
    views: TRAM_VIEWS.map((view, index) =>
      poses.map((pose) => ({ opacity: pose.opacities[index], offset: pose.offset })),
    ),
    camera: poses.map((pose) => ({
      transform: getCameraTransform(getCameraX(pose)),
      offset: pose.offset,
    })),
  };
}

// The drive on to this tile. The camera starts where the drive after the vote left it, keeps the
// same distance to the tram, and that distance moves smoothly to the one of this tile's wait.
function makeDriveOn() {
  const { points } = ROUTES.on;
  // Where the tram stopped, in the coordinates of the tile before.
  const stopX = points[0][0] + TILE_WIDTH;
  const startLead = getFollowCameraX(stopX) - stopX;
  const endLead = CAMERA_WAIT_X - points.at(-1)[0];
  return makeDrive("on", (pose) => {
    return pose.x + startLead + (endLead - startLead) * smoothStep(pose.offset);
  });
}

// Made once, when the page loads, so the click that starts the drive has less to do. "top" and
// "bottom": the drive after a vote. "on": the drive on to the next tile, after either vote.
const DRIVES = {
  top: makeDrive("top", (pose) => getFollowCameraX(pose.x)),
  bottom: makeDrive("bottom", (pose) => getFollowCameraX(pose.x)),
  on: makeDriveOn(),
};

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

// The player throws the lever: its 4 frames play one after the other, and the signal turns
// green. backward: the lever goes back, after a vote that failed.
export function animateLever(root, backward = false) {
  const frames = root.querySelectorAll(".scene-round .scene-player-frame");
  return [...frames].map((frame, index) =>
    frame.animate(
      [...frames].map((other, shown) => ({
        opacity: shown === index ? 1 : HIDDEN,
        easing: "step-end",
      })),
      { duration: LEVER_MS, fill: "both", direction: backward ? "reverse" : "normal" },
    ),
  );
}

// A change at once, after a delay.
function swapOpacity(element, opacity, delay) {
  return element.animate([{ opacity }, { opacity }], { delay, duration: 1, fill: "forwards" });
}

// A doll the tram hits: it flies off in an arc (flight.js), and where it lies still it is dead,
// and its blood spreads under it. count: how many dolls stand on the track. hitMs: when the tram
// touches it.
function animateHit(root, side, name, count, index, hitMs) {
  const find = (part) =>
    root.querySelector(`.scene-round .${part}[data-side="${side}"][data-index="${index}"]`);
  const landedMs = hitMs + FLIGHT_MS;
  return [
    find("scene-doll-knock").animate(getFlightKeyframes(side, name, count, index), {
      delay: hitMs,
      duration: FLIGHT_MS,
      fill: "both",
    }),
    // It stops to tremble (index.css), so it ends exactly on its dead doll.
    find("scene-doll").animate([{ rotate: "0deg" }, { rotate: "0deg" }], {
      delay: hitMs,
      duration: 1,
      fill: "forwards",
    }),
    find("scene-doll-knock").animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: landedMs + SWAP_MS,
      duration: SWAP_MS,
      fill: "both",
    }),
    find("scene-doll-shadow").animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: hitMs,
      duration: 150,
      fill: "both",
    }),
    find("scene-dead").animate([{ opacity: HIDDEN }, { opacity: 1 }], {
      delay: landedMs,
      duration: SWAP_MS,
      fill: "both",
    }),
    find("scene-blood").animate(
      [
        { opacity: HIDDEN, transform: "scale(0.2)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      {
        delay: landedMs,
        duration: BLOOD_MS,
        easing: "cubic-bezier(0.2, 1.6, 0.4, 1)",
        fill: "both",
      },
    ),
  ];
}

// Starts the drive after a vote on side ("top" or "bottom") and returns its animations, so the
// caller can cancel them. root: the stage, the element the camera moves. With reduced motion,
// every part jumps to its end at once.
export function startDrive(root, side) {
  const { animations } = animateDrive(root, DRIVES[side], getStartDelaySeconds(side) * 1000);
  if (side === "bottom") {
    animations.push(...animateLever(root));
  }

  const hitDolls = root.querySelectorAll(`.scene-round .scene-doll-knock[data-side="${side}"]`);
  const count = hitDolls.length;
  const hitTimes = [];
  hitDolls.forEach((doll) => {
    const index = Number(doll.dataset.index);
    const { name } = doll.dataset;
    const hitMs = getSecondsUntilHit(side, name, getDollX(count, index)) * 1000;
    hitTimes.push(hitMs);
    animations.push(...animateHit(root, side, name, count, index, hitMs));
  });

  // Nobody smiles when someone dies: at the first hit, every doll left standing starts to cry.
  const firstHitMs = Math.min(...hitTimes);
  root
    .querySelectorAll(`.scene-round .scene-dolls:not([data-side="${side}"]) .scene-face`)
    .forEach((face) => {
      const opacity = face.dataset.face === "crying" ? 1 : HIDDEN;
      animations.push(swapOpacity(face, opacity, firstHitMs));
    });

  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// Starts the drive on from the tile before, where the last vote was on lastSide: the tram drives
// from where it stopped to its wait before this tile's switch, and the camera follows. After a
// pull the camera steps down with it, and the dolls left on the upper track there fade out. The
// player there fades out too. Returns the animations. With reduced motion, the scene cuts to the
// end at once.
export function startArrival(root, lastSide) {
  const { animations, timing } = animateDrive(root, DRIVES.on, 0);
  animations.push(
    root
      .querySelector(".scene-round-before .scene-player")
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: PLAYER_FADE_MS, fill: "both" }),
  );
  if (lastSide === "bottom") {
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

// How long the drive on takes, in seconds: the tram rocks in its wait, and the answers unlock,
// only after it.
export function getArrivalSeconds() {
  if (prefersReducedMotion()) {
    return 0;
  }
  return DRIVES.on.seconds;
}
