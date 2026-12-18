// The player at the lever: 4 painted frames on top of each other, from left to pulled. The player
// stands on the grass at the switch, or for the label "You" on the lower track. There the player
// is the one the tram hits: the doll flies off (Doll.jsx) and only the lever stays.
import { swapOpacity } from "./effects.js";
import { LEVER_OFFSET_X, PLAYER, PLAYER_ON_TRACK } from "./geometry.js";
import { GroundShadow, StandingSprite } from "./Sprite.jsx";
import { HIDDEN } from "./sprites.js";

const FRAMES = ["player-1", "player-2", "player-3", "player-4"];
// The lever's frames play this fast, one after the other.
const FRAME_MS = 70;
const LEVER_MS = (FRAMES.length - 1) * FRAME_MS;

// shownFrame: the frame that shows before an animation.
function Frames({ shownFrame }) {
  return FRAMES.map((name, index) => (
    <StandingSprite
      key={name}
      name={name}
      className="scene-player-frame"
      opacity={index === shownFrame ? 1 : HIDDEN}
    />
  ));
}

// The lever without the player. It shows after the hit.
function LeverAlone({ isShown }) {
  return (
    <g transform={`translate(${LEVER_OFFSET_X} 0)`}>
      <StandingSprite
        name="player-lever"
        className="scene-lever-alone"
        opacity={isShown ? 1 : HIDDEN}
      />
    </g>
  );
}

// isOnTrack: the lineup of the lower track has the place "lever" (lineup.js). There the player
// trembles while the player points at "Pull it" (isWorried), like the other dolls.
// isPulled: the round is over and the lever was pulled.
export default function Player({ isOnTrack, isPulled, isWorried, shadowFill }) {
  const { x, y } = isOnTrack ? PLAYER_ON_TRACK : PLAYER;
  const isHit = isOnTrack && isPulled;
  return (
    <g className="scene-player" transform={`translate(${x} ${y})`}>
      <GroundShadow rx={86} ry={13} fill={shadowFill} />
      {!isHit && (
        <g className={isOnTrack && isWorried ? "scene-tremble" : undefined}>
          <Frames shownFrame={isPulled ? FRAMES.length - 1 : 0} />
        </g>
      )}
      {isOnTrack && <LeverAlone isShown={isHit} />}
    </g>
  );
}

// The frames of the current round, from left to pulled.
function findFrames(root) {
  return [...root.querySelectorAll(".scene-round .scene-player-frame")];
}

// The player throws the lever: its 4 frames play one after the other, and the signal turns
// green. root: the stage. backward: the lever goes back, after a vote that failed.
export function animateLever(root, backward = false) {
  const frames = findFrames(root);
  return frames.map((frame, index) =>
    frame.animate(
      frames.map((other, shown) => ({
        opacity: shown === index ? 1 : HIDDEN,
        easing: "step-end",
      })),
      { duration: LEVER_MS, fill: "both", direction: backward ? "reverse" : "normal" },
    ),
  );
}

// The tram hits the player on the track: only the lever stays.
export function animateLeverLeftAlone(root, hitMs) {
  const lever = root.querySelector(".scene-round .scene-lever-alone");
  return [swapOpacity(findFrames(root).at(-1), 0, hitMs), swapOpacity(lever, 1, hitMs)];
}
