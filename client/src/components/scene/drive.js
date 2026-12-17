// The motion of the scene, as Web Animations: after a vote, the lever, the tram on its route, the
// camera that follows it, the dolls it knocks off the track and every doll's face. Before a new
// dilemma, the tram drives on from the last tile to this one, with the camera. Each part plays
// from a time worked out in timing.js, so the parts stay in step without a check on every frame.
// Everything moves with transform and opacity only, so the browser can play it off the main
// thread.
import { CAMERA_AFTER_X, CAMERA_WAIT_X, DOLL_XS, LANDING, STAGE, TILE_WIDTH } from "./geometry.js";
import {
  getDistanceAt,
  getDriveSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "./timing.js";
import { getTramPose, TRAM_VIEWS } from "./tram-pose.js";

// The tram's route is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 90;
// The lever's 4 painted frames play this fast, one after the other.
const LEVER_FRAME_MS = 70;
const FACE_CHANGE_MS = 120;
const KNOCK_MS = 650;
// How far a knocked doll turns in the air before it lands on its side.
const LANDING_TURN = 95;
const LANDED_MS = 90;
const BLOOD_MS = 260;
// While the tram drives from the first of these x to the second, the camera moves from its wait
// to its place after the drive.
const CAMERA_FOLLOW = [1000, 1600];
// A part that is hidden, but not fully: the browser skips a part with opacity 0 when it paints,
// so it would decode its image only when it shows, and that frame would be slow.
export const HIDDEN = 0.004;

export function getTramTransform(pose, offsetX = 0) {
  return `translate(${pose.x + offsetX}px, ${pose.y}px) rotate(${pose.tilt}deg)`;
}

// The stage's left edge sits in the middle of the window. A percent of the stage's own width
// keeps the move the same on every screen size.
export function getCameraTransform(cameraX) {
  return `translateX(${(-(cameraX - STAGE.left) / STAGE.width) * 100}%)`;
}

function smoothStep(value) {
  const share = Math.min(1, Math.max(0, value));
  return share * share * (3 - 2 * share);
}

// Where the camera is while the tram is at tramX on a drive after a vote.
function getFollowCameraX(tramX) {
  const share = smoothStep((tramX - CAMERA_FOLLOW[0]) / (CAMERA_FOLLOW[1] - CAMERA_FOLLOW[0]));
  return CAMERA_WAIT_X + (CAMERA_AFTER_X - CAMERA_WAIT_X) * share;
}

// The keyframes of a drive: the tram's move, each view's opacity, and on a drive after a vote,
// the camera. offsetX moves the route: the drive on starts in the tile before this one.
function makeDriveKeyframes(route, offsetX) {
  const seconds = getDriveSeconds(route);
  const poses = [];
  for (let sample = 0; sample <= SAMPLES; sample++) {
    poses.push(getTramPose(route, getDistanceAt(route, (seconds * sample) / SAMPLES)));
  }
  return {
    move: poses.map((pose) => ({ transform: getTramTransform(pose, offsetX) })),
    views: TRAM_VIEWS.map((view, index) =>
      poses.map((pose) => ({ opacity: pose.opacities[index] })),
    ),
    camera: poses.map((pose) => ({ transform: getCameraTransform(getFollowCameraX(pose.x)) })),
  };
}

// Made once, when the page loads, so the click that starts the drive has less to do.
const DRIVE_KEYFRAMES = {
  top: makeDriveKeyframes("top", 0),
  bottom: makeDriveKeyframes("bottom", 0),
  on: makeDriveKeyframes("on", -TILE_WIDTH),
};
// On the drive on, the camera swings from where it was after the vote to this tile's wait.
const ARRIVAL_CAMERA = [
  { transform: getCameraTransform(CAMERA_AFTER_X - TILE_WIDTH) },
  { transform: getCameraTransform(CAMERA_WAIT_X) },
];

function animateTram(svg, route, delayMs) {
  const keyframes = DRIVE_KEYFRAMES[route];
  const timing = {
    delay: delayMs,
    duration: getDriveSeconds(route) * 1000,
    easing: "linear",
    fill: "both",
  };
  const animations = [svg.querySelector(".scene-tram-move").animate(keyframes.move, timing)];
  keyframes.views.forEach((viewKeyframes, index) => {
    const view = svg.querySelector(`.scene-tram-view[data-view="${index}"]`);
    animations.push(view.animate(viewKeyframes, timing));
  });
  return { animations, timing };
}

// The player throws the lever: its 4 frames play one after the other, and the signal turns
// green. backward: the lever goes back, after a vote that failed.
export function animateLever(svg, backward = false) {
  const frames = svg.querySelectorAll(".scene-round .scene-player-frame");
  return [...frames].map((frame, index) =>
    frame.animate(
      [...frames].map((other, shown) => ({
        opacity: shown === index ? 1 : HIDDEN,
        easing: "step-end",
      })),
      {
        duration: (frames.length - 1) * LEVER_FRAME_MS,
        fill: "both",
        direction: backward ? "reverse" : "normal",
      },
    ),
  );
}

// A doll the tram hits: a blood piece splashes onto the track, the doll flies off in an arc,
// and where it lands it lies dead in its own blood.
function animateHit(svg, side, index) {
  const { dx, dy } = LANDING[side];
  const hitMs = getSecondsUntilHit(side, DOLL_XS[index]) * 1000;
  const find = (part) =>
    svg.querySelector(`.scene-round .${part}[data-side="${side}"][data-index="${index}"]`);
  const landedTiming = { delay: hitMs + KNOCK_MS - LANDED_MS, duration: LANDED_MS, fill: "both" };
  return [
    find("scene-doll-knock").animate(
      [
        { transform: "translate(0px, 0px) rotate(0deg)" },
        {
          transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 110}px) rotate(${LANDING_TURN * 0.8}deg)`,
          offset: 0.45,
        },
        { transform: `translate(${dx}px, ${dy}px) rotate(${LANDING_TURN}deg)` },
      ],
      { delay: hitMs, duration: KNOCK_MS, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)", fill: "both" },
    ),
    find("scene-doll-knock").animate([{ opacity: 1 }, { opacity: 0 }], landedTiming),
    find("scene-doll-shadow").animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: hitMs,
      duration: 150,
      fill: "both",
    }),
    find("scene-dead").animate(
      [
        { opacity: HIDDEN, transform: "scale(1.15, 0.7)" },
        { opacity: 1, transform: "scale(1, 1)" },
      ],
      { ...landedTiming, duration: LANDED_MS * 2, easing: "ease-out" },
    ),
    find("scene-blood").animate(
      [
        { opacity: HIDDEN, transform: "scale(0.2)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      { delay: hitMs, duration: BLOOD_MS, easing: "cubic-bezier(0.2, 1.6, 0.4, 1)", fill: "both" },
    ),
  ];
}

// Starts the drive after a vote on side ("top" or "bottom") and returns its animations, so the
// caller can cancel them. stage: the element the camera moves. With reduced motion, every part
// jumps to its end at once.
export function startDrive(svg, stage, side) {
  const { animations, timing } = animateTram(svg, side, getStartDelaySeconds(side) * 1000);
  animations.push(stage.animate(DRIVE_KEYFRAMES[side].camera, timing));
  if (side === "bottom") {
    animations.push(...animateLever(svg));
  }

  const hitDolls = svg.querySelectorAll(`.scene-round .scene-doll-knock[data-side="${side}"]`);
  hitDolls.forEach((doll) => animations.push(...animateHit(svg, side, Number(doll.dataset.index))));

  // Nobody smiles when someone dies: at the first hit, every doll left standing starts to cry.
  const firstHitMs = getSecondsUntilHit(side, DOLL_XS[0]) * 1000;
  svg.querySelectorAll(".scene-round .scene-doll-crying").forEach((face) => {
    animations.push(
      face.animate([{ opacity: HIDDEN }, { opacity: 1 }], {
        delay: firstHitMs,
        duration: FACE_CHANGE_MS,
        fill: "both",
      }),
    );
  });

  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// Starts the drive on from the tile before: the tram drives from where it stopped after the last
// vote to its wait before this tile's switch, and the camera swings along. Returns the
// animations. With reduced motion, the scene cuts to the end at once.
export function startArrival(svg, stage) {
  const { animations, timing } = animateTram(svg, "on", 0);
  animations.push(stage.animate(ARRIVAL_CAMERA, { ...timing, easing: "ease-in-out" }));
  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// How long the drive on takes, in seconds: the tram rocks in its wait only after it.
export function getArrivalSeconds() {
  if (prefersReducedMotion()) {
    return 0;
  }
  return getDriveSeconds("on");
}
