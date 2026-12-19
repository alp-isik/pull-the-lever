// The player at the lever: 4 painted frames on top of each other, from left to pulled. The player
// stands on the grass at the switch, or for the label "You" on the lower track. There the player lets
// go of the lever and raises the hands while the player points at "Pull it". The tram hits the player
// there: the doll flies off (Doll.jsx) and only the lever stays.
import { swapOpacity } from "./effects.js";
import { DOLL_MIDDLE_X, LEVER_OFFSET_X, PLAYER, PLAYER_ON_TRACK } from "./geometry.js";
import { GroundShadow, StandingSprite } from "./Sprite.jsx";
import { HIDDEN } from "./sprites.js";
import StandingDoll, { getHandsStyle } from "./StandingDoll.jsx";

const FRAMES = ["player/frame-1", "player/frame-2", "player/frame-3", "player/frame-4"];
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
      style={{ opacity: index === shownFrame ? 1 : HIDDEN }}
    />
  ));
}

// The lever without the player: pulled, after the hit.
function LeverAlone({ isShown }) {
  return (
    <g transform={`translate(${LEVER_OFFSET_X} 0)`}>
      <StandingSprite
        name="player/lever-pulled"
        className="scene-lever-alone"
        style={{ opacity: isShown ? 1 : HIDDEN }}
      />
    </g>
  );
}

// The player without a hand on the lever, next to the lever that is still left. It shows from the
// first step of the hands (index.css).
function HandsUp() {
  return (
    <g className="scene-hands-up">
      <g transform={`translate(${LEVER_OFFSET_X} 0)`}>
        <StandingSprite name="player/lever-left" />
      </g>
      <g transform={`translate(${DOLL_MIDDLE_X - PLAYER_ON_TRACK.x} 0)`}>
        <StandingDoll name="you" index={0} />
      </g>
    </g>
  );
}

// isOnTrack: the lineup of the lower track has the place "lever" (lineup.js). There the player
// trembles while the player points at "Pull it" (isWorried), like the other dolls, and raises the
// hands until the vote (isPicked). The vote needs the hand on the lever at once.
// isPulled: the round is over and the lever was pulled.
export default function Player({ isOnTrack, isPicked, isPulled, isWorried, shadowFill }) {
  const { x, y } = isOnTrack ? PLAYER_ON_TRACK : PLAYER;
  const isHit = isOnTrack && isPulled;
  const canRaiseHands = isOnTrack && !isPicked;
  return (
    <g className="scene-player" transform={`translate(${x} ${y})`}>
      <GroundShadow rx={86} ry={13} fill={shadowFill} />
      {!isHit && (
        <g
          className={isOnTrack && isWorried ? "scene-tremble" : undefined}
          data-face={isWorried ? "worried" : "calm"}
        >
          {/* It takes the same steps as the doll in HandsUp. */}
          <g className={canRaiseHands ? "scene-hands" : undefined} style={getHandsStyle("you", 0)}>
            <g className="scene-hand-on-lever">
              <Frames shownFrame={isPulled ? FRAMES.length - 1 : 0} />
            </g>
            {canRaiseHands && <HandsUp />}
          </g>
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
