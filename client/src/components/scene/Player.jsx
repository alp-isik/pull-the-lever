// The player next to the lever: painted frames on top of each other, from the arms down to the lever
// pulled over. The player stands on the grass at the turnout, or for the label "You" on the lower
// track. There the player raises the hands while the player points at "Pull it". The tram hits the
// player there: the doll flies off (Doll.jsx) and only the lever stays.
import DollPictures, { getStepsStyle } from "./DollPictures.jsx";
import { swapOpacity } from "./effects.js";
import { DOLL_MIDDLE_X, LEVER_OFFSET_X, PLAYER, PLAYER_ON_TRACK } from "./geometry.js";
import { GroundShadow, StandingSprite } from "./Sprite.jsx";
import { getDollFolder, HIDDEN, PLAYER_FRAMES } from "./sprites.js";
import { prefersReducedMotion } from "./timing.js";
import { getVoices } from "./voices.js";

// The frames play this fast, one after the other. All of them fit in the time that the tram waits
// for the lever (timing.js: SWITCH_SECONDS).
const FRAME_MS = 60;
const FOLDER = getDollFolder("you", false);
const [VOICE] = getVoices(["you"]);
const PULL_MS = (PLAYER_FRAMES.length - 1) * FRAME_MS;

// shownFrame: the frame that shows before an animation.
function Frames({ shownFrame }) {
  return PLAYER_FRAMES.map((name, index) => (
    <StandingSprite
      key={name}
      name={name}
      className="scene-player-frame"
      isHidden={index !== shownFrame}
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
        isHidden={!isShown}
        style={{ opacity: isShown ? 1 : HIDDEN }}
      />
    </g>
  );
}

// The player with the hands on their way up, next to the lever that is still left. It shows from the
// first step of the hands (scene.css).
function HandsUp() {
  return (
    <g className="scene-hands-up">
      <g transform={`translate(${LEVER_OFFSET_X} 0)`}>
        <StandingSprite name="player/lever-left" isHidden />
      </g>
      <g transform={`translate(${DOLL_MIDDLE_X - PLAYER_ON_TRACK.x} 0)`}>
        <DollPictures folder={FOLDER} voice={VOICE} index={0} />
      </g>
    </g>
  );
}

// isOnTrack: the lineup of the lower track has the place "lever" (lineup.js). There the player
// trembles while the player points at "Pull it" (face), like the other dolls, and raises the
// hands until the vote (isPicked). The vote needs a hand for the lever at once.
// isPulled: the round is over and the lever was pulled.
export default function Player({ isOnTrack, isPicked, isPulled, face, shadowFill }) {
  const { x, y } = isOnTrack ? PLAYER_ON_TRACK : PLAYER;
  const isHit = isOnTrack && isPulled;
  const canRaiseHands = isOnTrack && !isPicked;
  return (
    <g className="scene-player" transform={`translate(${x} ${y})`}>
      <GroundShadow rx={86} ry={13} fill={shadowFill} />
      {!isHit && (
        <g
          className={isOnTrack && face === "worried" ? "scene-tremble" : undefined}
          data-face={face}
        >
          {/* It takes the same steps as the doll in HandsUp. */}
          <g
            className={canRaiseHands ? "scene-steps" : undefined}
            style={getStepsStyle(FOLDER, VOICE, 0)}
          >
            <g className="scene-hands-down">
              <Frames shownFrame={isPulled ? PLAYER_FRAMES.length - 1 : 0} />
            </g>
            {canRaiseHands && <HandsUp />}
          </g>
        </g>
      )}
      {isOnTrack && <LeverAlone isShown={isHit} />}
    </g>
  );
}

// The frames of the current round, from the arms down to the lever pulled over.
function findFrames(root) {
  return [...root.querySelectorAll(".scene-round .scene-player-frame")];
}

// The player reaches for the lever, takes it and pulls it over: the frames play one after the other,
// and the signal turns green. root: the stage. backward: the lever goes back and the player lets go,
// after a vote that failed. With reduced motion, only the last frame shows.
export function animateLever(root, backward = false) {
  const frames = findFrames(root);
  const animations = frames.map((frame, index) =>
    frame.animate(
      frames.map((other, shown) => ({
        opacity: shown === index ? 1 : HIDDEN,
        easing: "step-end",
      })),
      { duration: PULL_MS, fill: "both", direction: backward ? "reverse" : "normal" },
    ),
  );
  if (prefersReducedMotion()) {
    animations.forEach((animation) => animation.finish());
  }
  return animations;
}

// The tram hits the player on the track: only the lever stays.
export function animateLeverLeftAlone(root, hitMs) {
  const lever = root.querySelector(".scene-round .scene-lever-alone");
  return [swapOpacity(findFrames(root).at(-1), 0, hitMs), swapOpacity(lever, 1, hitMs)];
}
