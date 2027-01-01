// The derailed tram on the grass, with the dust of its crash and the grass in front of it. It stays
// behind when the next tram drives on.
import { DERAIL } from "../geometry.js";
import { showGrass, swapOpacity } from "../motion/effects.js";
import Dust, { animateDust } from "../pictures/Dust.jsx";
import GrassFringe from "../pictures/GrassFringe.jsx";
import { GroundShadow, StandingSprite } from "../pictures/Sprite.jsx";
import { HIDDEN } from "../pictures/sprites.js";

// How long the wreck slides on.
const SLIDE_MS = 600;
// The grass in front of the wheels of the wagon that stands, and of the front one that has tipped over,
// from the middle of the wreck's base.
const GRASS = [
  { x: -137, y: -27, width: 175 },
  { x: 118, y: -4, width: 190 },
];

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
          <StandingSprite name={`tram/${tram}/wreck`} isHidden={!isCrashed} isAfterHit />
        </g>
        {/* It shows when the wreck lies still. */}
        {GRASS.map(({ x, y, width }, index) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <GrassFringe
              width={width}
              variant={index}
              isHidden={!isCrashed}
              isAfterHit
              className="scene-thing-grass"
              style={{ opacity }}
            />
          </g>
        ))}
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
    ...showGrass(crash, landMs + SLIDE_MS),
  ];
}
