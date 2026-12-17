// The motion of the scene, as Web Animations: after a vote, the lever and the switch, the tram on
// its route, the camera that follows it, the dolls it knocks off the track and every doll's face.
// Before a new dilemma, the tram drives on from the last tile to this one, with the camera: from
// the side track it backs out first, and the switch there swings back. Each part plays from a time
// worked out in timing.js, so the parts stay in step without a check on every frame.
// Everything moves with transform and opacity only, so the browser can play it off the main
// thread.
import {
  BACK_OUT_DISTANCE,
  CAMERA_AFTER_X,
  CAMERA_WAIT_X,
  DOLL_XS,
  LANDING,
  ROUTES,
  STAGE,
  SWITCH,
  TILE_WIDTH,
} from "./geometry.js";
import {
  getDistanceAt,
  getDriveSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
  SWITCH_SECONDS,
} from "./timing.js";
import { getTramPose, TRAM_VIEWS } from "./tram-pose.js";

// A drive is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 90;
// The lever's 4 painted frames play this fast, one after the other, and the switch swings while
// they play.
const LEVER_FRAME_MS = 70;
const LEVER_MS = 3 * LEVER_FRAME_MS;
const FACE_CHANGE_MS = 120;
const KNOCK_MS = 650;
// How far a knocked doll turns in the air before it lands on its side.
const LANDING_TURN = 95;
const LANDED_MS = 90;
const BLOOD_MS = 260;
// The player at the switch the tram leaves fades out this fast: the player is only at the
// current switch.
const PLAYER_FADE_MS = 250;
// While the tram drives from the first of these x to the second, the camera moves from its wait
// to its place after the drive.
const CAMERA_FOLLOW = [1000, 1600];
// A part that is hidden, but not fully: the browser skips a part with opacity 0 when it paints,
// so it would decode its image only when it shows, and that frame would be slow.
export const HIDDEN = 0.004;

export function getTramTransform(pose, offsetX = 0) {
  return `translate(${pose.x + offsetX}px, ${pose.y}px) rotate(${pose.tilt}deg)`;
}

// The switch's swinging rails turn on their left end, down to the side track when isTurned.
export function getSwitchTransform(isTurned) {
  return `rotate(${isTurned ? SWITCH.angle : 0}deg)`;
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

// A drive is made of legs. A leg drives a route from one distance to another, backward when the
// second is smaller, or waits.
const wholeRoute = (route) => ({ route, from: 0, to: ROUTES[route].length });
const BACK_OUT = { route: "bottom", from: ROUTES.bottom.length, to: BACK_OUT_DISTANCE };

function getLegSeconds(leg) {
  return leg.waitSeconds ?? getDriveSeconds(Math.abs(leg.to - leg.from));
}

// The tram's poses along the legs of a drive, each with its time as a share of the whole drive
// (offset), and the time of the drive in seconds.
function getDrivePoses(legs) {
  const seconds = legs.reduce((sum, leg) => sum + getLegSeconds(leg), 0);
  const poses = [];
  let legStart = 0;
  for (const leg of legs) {
    const legSeconds = getLegSeconds(leg);
    const steps = Math.max(1, Math.round((SAMPLES * legSeconds) / seconds));
    for (let step = poses.length === 0 ? 0 : 1; step <= steps; step++) {
      const time = (legSeconds * step) / steps;
      let pose = poses.at(-1);
      if (leg.route) {
        const along = getDistanceAt(Math.abs(leg.to - leg.from), time);
        pose = getTramPose(leg.route, leg.from + Math.sign(leg.to - leg.from) * along);
      }
      poses.push({ ...pose, offset: (legStart + time) / seconds });
    }
    legStart += legSeconds;
  }
  return { poses, seconds };
}

// The keyframes of a drive: the tram's move, each view's opacity, and the camera. offsetX moves
// the routes: a drive on starts in the tile before. getCameraX: where the camera is at a pose.
function makeDrive(legs, offsetX, getCameraX) {
  const { poses, seconds } = getDrivePoses(legs);
  return {
    seconds,
    move: poses.map((pose) => ({
      transform: getTramTransform(pose, offsetX),
      offset: pose.offset,
    })),
    views: TRAM_VIEWS.map((view, index) =>
      poses.map((pose) => ({ opacity: pose.opacities[index], offset: pose.offset })),
    ),
    camera: poses.map((pose) => ({
      transform: getCameraTransform(getCameraX(pose)),
      offset: pose.offset,
    })),
  };
}

// A drive on to this tile. The camera starts where the drive after the vote left it, keeps the
// same distance to the tram, and that distance moves smoothly to the one of this tile's wait.
function makeDriveOn(legs) {
  const first = legs[0];
  const last = legs.at(-1);
  const startX = getTramPose(first.route, first.from).x;
  const startLead = getFollowCameraX(startX) - startX;
  const endLead = CAMERA_WAIT_X + TILE_WIDTH - getTramPose(last.route, last.to).x;
  return makeDrive(legs, -TILE_WIDTH, (pose) => {
    const lead = startLead + (endLead - startLead) * smoothStep(pose.offset);
    return pose.x + lead - TILE_WIDTH;
  });
}

// Made once, when the page loads, so the click that starts the drive has less to do. "top" and
// "bottom": the drive after a vote. "onFromTop" and "onFromBottom": the drive on to the next tile
// after that vote. From the side track the tram backs out, waits for the switch and drives on.
const DRIVES = {
  top: makeDrive([wholeRoute("top")], 0, (pose) => getFollowCameraX(pose.x)),
  bottom: makeDrive([wholeRoute("bottom")], 0, (pose) => getFollowCameraX(pose.x)),
  onFromTop: makeDriveOn([wholeRoute("on")]),
  onFromBottom: makeDriveOn([
    BACK_OUT,
    { waitSeconds: SWITCH_SECONDS },
    wholeRoute("onAfterBackOut"),
  ]),
};

// Plays a drive: the tram, its views and the camera. Returns the animations and their timing.
function animateDrive(svg, stage, drive, delayMs) {
  const timing = { delay: delayMs, duration: drive.seconds * 1000, easing: "linear", fill: "both" };
  const animations = [
    svg.querySelector(".scene-tram-move").animate(drive.move, timing),
    stage.animate(drive.camera, timing),
  ];
  drive.views.forEach((viewKeyframes, index) => {
    const view = svg.querySelector(`.scene-tram-view[data-view="${index}"]`);
    animations.push(view.animate(viewKeyframes, timing));
  });
  return { animations, timing };
}

// The switch's rails in scope swing to the side track (isTurning) or back, after delayMs.
function animateSwitch(svg, scope, isTurning, delayMs) {
  return svg
    .querySelector(`${scope} .scene-switch`)
    .animate(
      [{ transform: getSwitchTransform(!isTurning) }, { transform: getSwitchTransform(isTurning) }],
      { delay: delayMs, duration: LEVER_MS, easing: "ease-in-out", fill: "both" },
    );
}

// The player throws the lever: its 4 frames play one after the other, the signal turns green,
// and the switch swings to the side track. backward: the lever and the switch go back, after a
// vote that failed.
export function animateLever(svg, backward = false) {
  const frames = svg.querySelectorAll(".scene-round .scene-player-frame");
  const animations = [...frames].map((frame, index) =>
    frame.animate(
      [...frames].map((other, shown) => ({
        opacity: shown === index ? 1 : HIDDEN,
        easing: "step-end",
      })),
      { duration: LEVER_MS, fill: "both", direction: backward ? "reverse" : "normal" },
    ),
  );
  animations.push(animateSwitch(svg, ".scene-round", !backward, 0));
  return animations;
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
  const { animations } = animateDrive(svg, stage, DRIVES[side], getStartDelaySeconds(side) * 1000);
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

// Starts the drive on from the tile before, where the last vote was on lastSide: the tram drives
// from where it stopped to its wait before this tile's switch, and the camera follows. From the
// side track it backs out first, and that switch swings back before the tram drives on. The
// player there fades out. Returns the animations. With reduced motion, the scene cuts to the end
// at once.
export function startArrival(svg, stage, lastSide) {
  const isFromSide = lastSide === "bottom";
  const { animations } = animateDrive(
    svg,
    stage,
    isFromSide ? DRIVES.onFromBottom : DRIVES.onFromTop,
    0,
  );
  animations.push(
    svg
      .querySelector(".scene-round-before .scene-player")
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: PLAYER_FADE_MS, fill: "both" }),
  );
  if (isFromSide) {
    animations.push(
      animateSwitch(svg, ".scene-round-before", false, getLegSeconds(BACK_OUT) * 1000),
    );
  }
  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// How long the drive on after a vote on lastSide takes, in seconds: the tram rocks in its wait
// only after it.
export function getArrivalSeconds(lastSide) {
  if (prefersReducedMotion()) {
    return 0;
  }
  return lastSide === "bottom" ? DRIVES.onFromBottom.seconds : DRIVES.onFromTop.seconds;
}
