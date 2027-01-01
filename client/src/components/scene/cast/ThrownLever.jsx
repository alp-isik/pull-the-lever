// The lever of the player on the lower track (Player.jsx), once the player is gone: the tram hits it right after him,
// and it comes to rest upside down in the grass, next to the track. Before the hit it is hidden.
import { LEVER_OFFSET_X, PLAYER_ON_TRACK } from "../geometry.js";
import { showGrass, swapOpacity } from "../motion/effects.js";
import { getThrowKeyframes } from "../motion/flight.js";
import { getSecondsUntilTouch } from "../motion/timing.js";
import GrassFringe from "../pictures/GrassFringe.jsx";
import { GroundShadow, StandingSprite } from "../pictures/Sprite.jsx";
import { HIDDEN } from "../pictures/sprites.js";
import { getStaging } from "../useStaging.js";

const THROW_MS = 700;
const THROW_HEIGHT = 80;
// It turns around its middle, which is this high over its base. Upside down it lies on the tip of its arm and on its
// signal, and its middle is lower.
const MIDDLE_HEIGHT = { standing: 45, lying: 22 };
const LYING_TURN = 132;
const GRASS_WIDTH = 120;

// Where the lever stands on the track: the middle of its base.
const START = { x: PLAYER_ON_TRACK.x + LEVER_OFFSET_X, y: PLAYER_ON_TRACK.y };
// The left side of its box, and of its arm.
const LEFT_SIDE = [
  { x: START.x - 40, y: START.y - 12 },
  { x: START.x - 24, y: START.y - 60 },
];

// How far the lever lies from where it stood, for the shadow on the grass and for the lever.
function getWays() {
  const { x, y } = getStaging().leverRest;
  const from = { x: START.x - x, y: START.y - y };
  return {
    shadow: { from, height: 0 },
    lever: {
      from: { x: from.x, y: from.y - MIDDLE_HEIGHT.standing + MIDDLE_HEIGHT.lying },
      height: THROW_HEIGHT,
      turn: LYING_TURN,
    },
  };
}

// isHit: the round is over, and it lies in the grass.
export default function ThrownLever({ isHit, shadowFill }) {
  const { x, y } = getStaging().leverRest;
  const opacity = isHit ? 1 : HIDDEN;
  return (
    <g className="scene-lever-alone" transform={`translate(${x} ${y})`} style={{ opacity }}>
      <g className="scene-lever-shadow">
        <GroundShadow rx={64} ry={12} fill={shadowFill} />
      </g>
      <g transform={`translate(0 ${-MIDDLE_HEIGHT.lying})`}>
        <g className="scene-lever-move">
          <g transform={`rotate(${LYING_TURN}) translate(0 ${MIDDLE_HEIGHT.standing})`}>
            <StandingSprite name="player/lever-pulled" isHidden={!isHit} isAfterHit />
          </g>
        </g>
      </g>
      <GrassFringe
        width={GRASS_WIDTH}
        variant={1}
        isHidden={!isHit}
        isAfterHit
        className="scene-thing-grass"
        style={{ opacity }}
      />
    </g>
  );
}

// The tram hits the player on the track, and then the lever. root: the stage. hitMs: when it hits the player.
export function animateLeverHit(root, hitMs) {
  const lever = root.querySelector(".scene-round .scene-lever-alone");
  const touchMs = Math.max(hitMs, getSecondsUntilTouch("bottom", LEFT_SIDE) * 1000);
  const timing = { delay: touchMs, duration: THROW_MS, fill: "both" };
  const ways = getWays();
  return [
    swapOpacity(lever, 1, hitMs),
    lever.querySelector(".scene-lever-shadow").animate(getThrowKeyframes(ways.shadow), timing),
    lever.querySelector(".scene-lever-move").animate(getThrowKeyframes(ways.lever), timing),
    ...showGrass(lever, touchMs + THROW_MS),
  ];
}
