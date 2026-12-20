// The derailed tram on the grass, with the dust of its crash. It stays behind when the next
// tram drives on.
import Dust, { animateDust } from "./Dust.jsx";
import { swapOpacity } from "./effects.js";
import { DERAIL } from "./geometry.js";
import { GroundShadow, StandingSprite } from "./Sprite.jsx";
import { HIDDEN } from "./sprites.js";

// How long the wreck slides on.
const SLIDE_MS = 600;

// tram: the city whose colors it has (trams.js).
// isCrashed: the round is over, so the wreck lies there without motion.
export default function Wreck({ tram, isCrashed, shadowFill }) {
  const { land, rest } = DERAIL;
  const opacity = isCrashed ? 1 : HIDDEN;
  return (
    <g className="scene-crash">
      <g transform={`translate(${rest.x} ${rest.y})`}>
        <g className="scene-wreck" style={{ opacity }}>
          {/* Under the wagon that stands, and under the front one that has tipped over. */}
          <GroundShadow cx={-140} cy={-26} rx={125} ry={14} fill={shadowFill} />
          <GroundShadow cx={95} cy={-12} rx={165} ry={20} fill={shadowFill} />
          <StandingSprite name={`tram/${tram}/wreck`} isHidden={!isCrashed} />
        </g>
      </g>
      {!isCrashed && (
        <g transform={`translate(${land.x + 40} ${land.y + 40})`}>
          <Dust scale={1.8} />
        </g>
      )}
    </g>
  );
}

// root: the stage. landMs: when the tram lands on the grass.
export function animateCrash(root, landMs) {
  const { land, rest } = DERAIL;
  const crash = root.querySelector(".scene-round .scene-crash");
  const wreck = crash.querySelector(".scene-wreck");
  const slide = { x: land.x - rest.x, y: land.y - rest.y };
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
    animateDust(crash, landMs),
  ];
}
