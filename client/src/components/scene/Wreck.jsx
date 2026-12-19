// The derailed tram on the grass, with the dust of its crash and a loose wheel. It stays behind
// when the next tram drives on.
import Dust, { animateDust } from "./Dust.jsx";
import { swapOpacity } from "./effects.js";
import { getThrowKeyframes } from "./flight.js";
import { DERAIL } from "./geometry.js";
import { GroundShadow, StandingSprite } from "./Sprite.jsx";
import { HIDDEN } from "./sprites.js";

// How long the wreck slides on, and how long the wheel rolls.
const SLIDE_MS = 600;
const WHEEL_MS = 900;
const WHEEL_TURN = 500;

// isCrashed: the round is over, so the wreck lies there without motion.
export default function Wreck({ isCrashed, shadowFill }) {
  const { land, rest, wheel } = DERAIL;
  const opacity = isCrashed ? 1 : HIDDEN;
  return (
    <g className="scene-crash">
      <g transform={`translate(${rest.x} ${rest.y})`}>
        <g className="scene-wreck" style={{ opacity }}>
          <GroundShadow rx={140} ry={20} fill={shadowFill} />
          <StandingSprite name="tram/wreck" />
        </g>
      </g>
      <g transform={`translate(${wheel.x} ${wheel.y})`}>
        <g className="scene-wheel" style={{ opacity, transformOrigin: "0px -22px" }}>
          <StandingSprite name="tram/wheel" />
        </g>
      </g>
      {!isCrashed && (
        <g transform={`translate(${land.x + 40} ${land.y + 40})`}>
          <Dust scale={1.2} />
        </g>
      )}
    </g>
  );
}

// root: the stage. landMs: when the tram lands on the grass.
export function animateCrash(root, landMs) {
  const { land, rest, wheel } = DERAIL;
  const crash = root.querySelector(".scene-round .scene-crash");
  const wreck = crash.querySelector(".scene-wreck");
  const looseWheel = crash.querySelector(".scene-wheel");
  const slide = { x: land.x - rest.x, y: land.y - rest.y };
  const roll = { x: land.x - wheel.x, y: land.y - wheel.y };
  return [
    swapOpacity(wreck, 1, landMs),
    wreck.animate(
      [
        {
          transform: `translate(${slide.x}px, ${slide.y}px) rotate(14deg)`,
          easing: "cubic-bezier(0.1, 0.7, 0.3, 1)",
        },
        {
          transform: `translate(${slide.x * 0.25}px, ${slide.y * 0.25}px) rotate(-3deg)`,
          offset: 0.5,
          easing: "ease-in-out",
        },
        { transform: "translate(0px, 0px) rotate(0deg)" },
      ],
      { delay: landMs, duration: SLIDE_MS, fill: "both" },
    ),
    swapOpacity(looseWheel, 1, landMs),
    looseWheel.animate(getThrowKeyframes({ from: roll, height: 60, turn: WHEEL_TURN }), {
      delay: landMs,
      duration: WHEEL_MS,
      fill: "both",
    }),
    animateDust(crash, landMs),
  ];
}
