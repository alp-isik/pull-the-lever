// A parked toy car on a track: how it looks, and what happens when the tram hits it. The tram
// crumples it and pushes it off the track, and it stays next to the track as a wreck.
import { showGrass, swapOpacity } from "../motion/effects.js";
import { getThrowKeyframes } from "../motion/flight.js";
import Dust, { animateDust } from "../pictures/Dust.jsx";
import GrassFringe from "../pictures/GrassFringe.jsx";
import { GroundShadow, StandingSprite } from "../pictures/Sprite.jsx";
import { HIDDEN } from "../pictures/sprites.js";

const PUSH_MS = 650;
// Off the main track the car is pushed up onto the band of grass, so it needs less of a hop.
const HOP_HEIGHT = { top: 10, bottom: 26 };
// The crumpled picture shows this long after the touch, in the dust.
const CRUMPLE_MS = 70;
// The grass in front of the wreck: from its loose wheel on the left to its back wheel, from its base.
const GRASS = { x: -37, width: 200 };

// item: see lineup.js. state: "waiting", or the end of a round: "left" (whole) or "dead" (a wreck).
// The groups put the car on its rest place, and the push starts from its spot on the track. The wreck
// lies in the grass next to the track, which shows when it lies still.
export default function Car({ item, state, shadowFill }) {
  const { x, y, rest } = item;
  const isWreck = state === "dead";
  const shadow = <GroundShadow rx={118} ry={16} fill={shadowFill} />;
  if (state === "left") {
    return (
      <g transform={`translate(${x} ${y})`}>
        {shadow}
        <StandingSprite name="things/car" />
      </g>
    );
  }
  return (
    <g transform={`translate(${rest.x} ${rest.y})`}>
      <g
        className="scene-thing-move"
        style={{ transform: isWreck ? "none" : `translate(${x - rest.x}px, ${y - rest.y}px)` }}
      >
        {shadow}
        <g className="scene-thing-squash">
          {!isWreck && <StandingSprite name="things/car" className="scene-thing-whole" />}
          <StandingSprite
            name="things/car-wreck"
            isHidden={!isWreck}
            isAfterHit
            className="scene-thing-broken"
            style={{ opacity: isWreck ? 1 : HIDDEN }}
          />
        </g>
        {!isWreck && <Dust scale={0.8} />}
      </g>
      <g transform={`translate(${GRASS.x} 0)`}>
        <GrassFringe
          width={GRASS.width}
          variant={1}
          isHidden={!isWreck}
          isAfterHit
          className="scene-thing-grass"
          style={{ opacity: isWreck ? 1 : HIDDEN }}
        />
      </g>
    </g>
  );
}

// element: the group around the car. hitMs: when the tram touches it.
export function animateCarHit(element, { side, x, y, rest }, hitMs) {
  const find = (part) => element.querySelector(`.${part}`);
  const push = getThrowKeyframes({
    from: { x: x - rest.x, y: y - rest.y },
    height: HOP_HEIGHT[side],
  });
  return [
    find("scene-thing-move").animate(push, { delay: hitMs, duration: PUSH_MS, fill: "both" }),
    find("scene-thing-squash").animate(
      [
        { transform: "scale(1, 1) rotate(0deg)" },
        { transform: "scale(0.82, 1.08) rotate(5deg)", offset: 0.2 },
        { transform: "scale(1.02, 0.97) rotate(-4deg)", offset: 0.55 },
        { transform: "scale(1, 1) rotate(0deg)" },
      ],
      { delay: hitMs, duration: PUSH_MS },
    ),
    swapOpacity(find("scene-thing-whole"), HIDDEN, hitMs + CRUMPLE_MS),
    swapOpacity(find("scene-thing-broken"), 1, hitMs + CRUMPLE_MS),
    animateDust(element, hitMs),
    ...showGrass(element, hitMs + PUSH_MS),
  ];
}
