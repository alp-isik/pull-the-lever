// The player next to the lever: painted frames on top of each other, from the arms down to the lever
// pulled over. While the player points at “Pull it”, a hand lies on the grip (useReach.js). The player
// stands on the grass at the turnout, where the grass hides the shoes and the bottom of the lever's box,
// or for the label "You" on the lower track. There the player raises the hands while the player points at
// "Pull it". The tram hits the player there: the doll flies off (Doll.jsx) and only the lever stays.
import { DOLL_MIDDLE_X, LEVER_OFFSET_X, PLAYER_ON_TRACK } from "../geometry.js";
import { playPictures, swapOpacity } from "../motion/effects.js";
import GrassFringe from "../pictures/GrassFringe.jsx";
import { GroundShadow, StandingSprite } from "../pictures/Sprite.jsx";
import { getDollFolder, HIDDEN, PLAYER_FRAMES } from "../pictures/sprites.js";
import { getVoices } from "../sound/voices.js";
import { getStaging } from "../useStaging.js";
import DollPictures, { getStepsStyle, isInFear } from "./DollPictures.jsx";

const FOLDER = getDollFolder("you", false);
const [VOICE] = getVoices(["you"]);
// From the left shoe to the right end of the lever's box.
const BASE_WIDTH = 140;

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

// The lever of a round that the player has left with the tram.
function LeverLeft({ isPulled }) {
  return (
    <g transform={`translate(${LEVER_OFFSET_X} 0)`}>
      <StandingSprite name={isPulled ? "player/lever-pulled" : "player/lever-left"} />
    </g>
  );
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
// first step of the hands (scene-people.css).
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
// isPulled: the round is over and the lever was pulled. isAway: it is over, and he left with the tram (ride/).
// handFrame: the frame that shows before the pull.
export default function Player({
  isOnTrack,
  isPicked,
  isPulled,
  isAway = false,
  handFrame = 0,
  face,
  shadowFill,
}) {
  const { x, y, scale = 1 } = isOnTrack ? PLAYER_ON_TRACK : getStaging().player;
  const isHit = isOnTrack && isPulled;
  const canRaiseHands = isOnTrack && !isPicked;
  if (isAway) {
    return (
      <g className="scene-player" transform={`translate(${x} ${y}) scale(${scale})`}>
        <g transform={`translate(${LEVER_OFFSET_X} 0)`}>
          <GroundShadow rx={64} ry={12} fill={shadowFill} />
        </g>
        <LeverLeft isPulled={isPulled} />
        <GrassFringe width={BASE_WIDTH} />
      </g>
    );
  }
  return (
    <g className="scene-player" transform={`translate(${x} ${y}) scale(${scale})`}>
      <GroundShadow rx={86} ry={13} fill={shadowFill} />
      {!isHit && (
        <g className={isOnTrack && isInFear(face) ? "scene-tremble" : undefined} data-face={face}>
          {/* It takes the same steps as the doll in HandsUp. */}
          <g
            className={canRaiseHands ? "scene-steps" : undefined}
            style={getStepsStyle(FOLDER, VOICE, 0)}
          >
            <g className="scene-hands-down">
              <Frames shownFrame={isPulled ? PLAYER_FRAMES.length - 1 : handFrame} />
            </g>
            {canRaiseHands && <HandsUp />}
          </g>
        </g>
      )}
      {isOnTrack ? <LeverAlone isShown={isHit} /> : <GrassFringe width={BASE_WIDTH} />}
    </g>
  );
}

// The frames of the current round, from the arms down to the lever pulled over.
function findFrames(root) {
  return [...root.querySelectorAll(".scene-round .scene-player-frame")];
}

// The player reaches for the lever, takes it and pulls it over: the frames play one after the other,
// and the signal turns green. root: the stage. handFrame: where the hand is already. It waits there for its moment,
// so the lever always moves at the same time.
export function animateLever(root, handFrame) {
  return playPictures(
    findFrames(root),
    PLAYER_FRAMES.map((_, frame) => Math.max(frame, handFrame)),
  );
}

// The lever goes back and the player lets go, after a vote that failed. Then his hand is free again (useReach.js).
export function animateLeverBack(root) {
  const animations = playPictures(
    findFrames(root),
    PLAYER_FRAMES.map((_, frame) => frame),
    true,
  );
  animations.forEach((animation) =>
    animation.finished.then(
      () => animation.cancel(),
      () => {},
    ),
  );
}

// The tram hits the player on the track: only the lever stays.
export function animateLeverLeftAlone(root, hitMs) {
  const lever = root.querySelector(".scene-round .scene-lever-alone");
  return [swapOpacity(findFrames(root).at(-1), 0, hitMs), swapOpacity(lever, 1, hitMs)];
}
