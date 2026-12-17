// The drive after a vote, as Web Animations on the scene's parts: the lever, the tram on its route,
// the dolls it knocks off the track, and every doll's face. Each part plays from a time worked out
// in timing.js, so the parts stay in step without a check on every frame.
import { DOLL_XS, LANDING, LANDING_TURNS } from "./geometry.js";
import {
  getDistanceAt,
  getDriveSeconds,
  getSecondsUntilHit,
  getStartDelaySeconds,
  prefersReducedMotion,
} from "./timing.js";
import { getTramPose, getViewLayout, TRAM_VIEWS } from "./tram-pose.js";

// The tram's route is sampled this many times. The browser draws straight steps between them.
const SAMPLES = 90;
const LEVER_SNAP_MS = 260;
const FACE_CHANGE_MS = 120;
const KNOCK_MS = 650;

// The CSS transform of a view's arms, stretched from where they meet the roof.
export function getArmsTransform(roof, armsScale) {
  return `translate(0px, ${roof}px) scale(1, ${armsScale}) translate(0px, ${-roof}px)`;
}

export function getBarTransform(barShift) {
  return `translate(0px, ${barShift}px)`;
}

export function getTramTransform(pose) {
  return `translate(${pose.x}px, ${pose.y}px) rotate(${pose.tilt}deg)`;
}

// The keyframes of each part of the tram on one side: the move, then for each view its opacity,
// its arms and its bar.
function makeTramKeyframes(side) {
  const seconds = getDriveSeconds(side);
  const poses = [];
  for (let sample = 0; sample <= SAMPLES; sample++) {
    poses.push(getTramPose(side, getDistanceAt(side, (seconds * sample) / SAMPLES)));
  }
  return {
    move: poses.map((pose) => ({ transform: getTramTransform(pose) })),
    views: TRAM_VIEWS.map((view, index) => {
      const { roof } = getViewLayout(view);
      const views = poses.map((pose) => pose.views[index]);
      return {
        view: views.map(({ opacity }) => ({ opacity })),
        arms: views.map(({ armsScale }) => ({ transform: getArmsTransform(roof, armsScale) })),
        bar: views.map(({ barShift }) => ({ transform: getBarTransform(barShift) })),
      };
    }),
  };
}

// Made once, when the page loads, so the click that starts the drive has less to do.
const TRAM_KEYFRAMES = { top: makeTramKeyframes("top"), bottom: makeTramKeyframes("bottom") };

function animateTram(svg, side) {
  const keyframes = TRAM_KEYFRAMES[side];
  const timing = {
    delay: getStartDelaySeconds(side) * 1000,
    duration: getDriveSeconds(side) * 1000,
    easing: "linear",
    fill: "both",
  };
  const animations = [svg.querySelector(".scene-tram-move").animate(keyframes.move, timing)];
  keyframes.views.forEach((parts, index) => {
    for (const [name, partKeyframes] of Object.entries(parts)) {
      const part = svg.querySelector(`.scene-tram-${name}[data-view="${index}"]`);
      animations.push(part.animate(partKeyframes, timing));
    }
  });
  return animations;
}

// The handle snaps over, and the lever squashes a little, like a spring.
function animateLever(svg) {
  const quick = { duration: 60, fill: "both" };
  return [
    svg.querySelector(".scene-lever-leave").animate([{ opacity: 1 }, { opacity: 0 }], quick),
    svg.querySelector(".scene-lever-pull").animate([{ opacity: 0.004 }, { opacity: 1 }], quick),
    svg
      .querySelector(".scene-lever")
      .animate(
        [
          { transform: "scale(1, 1)" },
          { transform: "scale(1.08, 0.92)" },
          { transform: "scale(1, 1)" },
        ],
        { duration: LEVER_SNAP_MS, easing: "ease-out" },
      ),
  ];
}

// A doll the tram hits flies off the track in an arc and lands on its side.
function animateHit(svg, side, index) {
  const { dx, dy } = LANDING[side];
  const turn = LANDING_TURNS[index];
  const timing = { delay: getSecondsUntilHit(side, DOLL_XS[index]) * 1000, fill: "both" };
  const doll = svg.querySelector(`.scene-doll-knock[data-side="${side}"][data-index="${index}"]`);
  const shadow = svg.querySelector(
    `.scene-doll-shadow[data-side="${side}"][data-index="${index}"]`,
  );
  return [
    doll.animate(
      [
        { transform: "translate(0px, 0px) rotate(0deg)" },
        {
          transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 110}px) rotate(${turn * 0.8}deg)`,
          offset: 0.45,
        },
        { transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg)` },
      ],
      { ...timing, duration: KNOCK_MS, easing: "cubic-bezier(0.2, 0.7, 0.4, 1)" },
    ),
    shadow.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, duration: 150 }),
  ];
}

// Starts the drive on side ("top" or "bottom") and returns its animations, so the caller can
// cancel them. With reduced motion, every part jumps to its end at once.
export function startDrive(svg, side) {
  const animations = animateTram(svg, side);
  if (side === "bottom") {
    animations.push(...animateLever(svg));
  }

  const hitDolls = svg.querySelectorAll(`.scene-doll-knock[data-side="${side}"]`);
  hitDolls.forEach((doll) => animations.push(...animateHit(svg, side, Number(doll.dataset.index))));

  // Nobody smiles when someone dies: at the first hit, every doll starts to cry.
  const firstHitMs = getSecondsUntilHit(side, DOLL_XS[0]) * 1000;
  svg.querySelectorAll(".scene-doll-crying").forEach((face) => {
    animations.push(
      face.animate([{ opacity: 0.004 }, { opacity: 1 }], {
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
