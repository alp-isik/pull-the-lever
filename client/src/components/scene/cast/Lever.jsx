// The lever at the turnout, alone in the grass: the hand on it is the one of the person who plays. While the player
// points at “Pull it” it leans a little, and after that vote it swings over and its lamp turns green.
// Three pictures: the box without an arm, the same box with a green lamp over it, and the arm, which turns around the
// axle. The bolt of the axle shows once more, in front of the arm.
import { useId } from "react";
import { swapOpacity } from "../motion/effects.js";
import { prefersReducedMotion } from "../motion/timing.js";
import GrassFringe from "../pictures/GrassFringe.jsx";
import { GroundShadow, Picture, StandingSprite } from "../pictures/Sprite.jsx";
import { HIDDEN } from "../pictures/sprites.js";
import { getStaging } from "../useStaging.js";

const BOX = "turnout-lever/box";
const GREEN_BOX = "turnout-lever/box-green";
const ARM = "turnout-lever/arm";
// The blades stand this far in front of the box, in units, so only their tips cover its bottom edge.
const GRASS = { width: 120, y: 12 };

// The middle of the axle in units: next to the middle of the ground under the box, and in the picture of the arm.
const AXLE = { x: -5.2, y: -21 };
const ARM_AXLE = { x: 9.3, y: 77.9 };
const BOLT_RADIUS = 5.9;
// The arm is painted straight up, and it rests to the right.
const REST_TURN = 27;

// How far the arm turns from its rest, in degrees.
const LEAN = -12;
const OVER = -43;
// It starts slowly, as a heavy one, and swings a bit on when it is over. The blades turn with it (land/Tracks.jsx),
// and the tram waits for it (motion/timing.js: SWITCH_SECONDS).
const SWING_MS = 400;
const OVER_AT = 0.85;

const getTurn = (degrees) => `rotate(${degrees}deg)`;

// isLeaning: the player points at “Pull it”, or has picked it. isPulled: the round is over, and it was pulled.
export default function Lever({ isLeaning = false, isPulled = false, shadowFill }) {
  const boltId = useId();
  const { x, y, scale } = getStaging().lever;
  const turn = isPulled ? OVER : isLeaning ? LEAN : 0;
  return (
    <g className="scene-lever" transform={`translate(${x} ${y}) scale(${scale})`}>
      <clipPath id={boltId}>
        <circle cx={AXLE.x} cy={AXLE.y} r={BOLT_RADIUS} />
      </clipPath>
      <GroundShadow rx={64} ry={12} fill={shadowFill} />
      <g className="scene-lever-parts">
        <StandingSprite name={BOX} />
        <g className="scene-lever-green" style={{ opacity: isPulled ? 1 : HIDDEN }}>
          <StandingSprite name={GREEN_BOX} isHidden={!isPulled} isAfterHit />
        </g>
        <g transform={`translate(${AXLE.x} ${AXLE.y})`}>
          <g className="scene-lever-arm" style={{ transform: getTurn(turn) }}>
            <g transform={`rotate(${REST_TURN})`}>
              <Picture name={ARM} x={-ARM_AXLE.x} y={-ARM_AXLE.y} />
            </g>
          </g>
        </g>
        <g clipPath={`url(#${boltId})`}>
          <StandingSprite name={BOX} />
        </g>
      </g>
      <g transform={`translate(0 ${GRASS.y})`}>
        <GrassFringe width={GRASS.width} />
      </g>
    </g>
  );
}

// The arm swings over from where it leans, and the lamp turns green. root: the stage. There is no such lever when the
// player stands on the track with one (Player.jsx).
export function animateLever(root) {
  const lever = root.querySelector(".scene-round .scene-lever");
  if (!lever) {
    return [];
  }
  return [
    lever
      .querySelector(".scene-lever-arm")
      .animate(
        [
          { easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
          { transform: getTurn(OVER), offset: OVER_AT, easing: "ease-out" },
          { transform: getTurn(OVER + 4), offset: 0.93, easing: "ease-in" },
          { transform: getTurn(OVER) },
        ],
        { duration: SWING_MS, fill: "both" },
      ),
    swapOpacity(lever.querySelector(".scene-lever-green"), 1, SWING_MS * OVER_AT),
  ];
}

// It goes back after a vote that failed.
export function animateLeverBack(root) {
  if (!prefersReducedMotion()) {
    root
      .querySelector(".scene-round .scene-lever-arm")
      ?.animate([{ transform: getTurn(OVER) }, {}], {
        duration: SWING_MS / 2,
        easing: "ease-in-out",
      });
  }
}
