// The player on the lower track, for the label "You", next to the lever: painted frames on top of each other, from the
// arms down to the lever pulled over. It is the only question that shows the player: everywhere else the lever stands
// alone (Lever.jsx). The player raises the hands while the person who plays points at "Pull it". The tram hits the
// player there: the doll flies off (Doll.jsx), and then the lever (ThrownLever.jsx).
import { DOLL_MIDDLE_X, LEVER_OFFSET_X, PLAYER_ON_TRACK } from "../geometry.js";
import { playPictures, swapOpacity } from "../motion/effects.js";
import { GroundShadow, StandingSprite } from "../pictures/Sprite.jsx";
import { getDollFolder, HIDDEN, PLAYER_FRAMES } from "../pictures/sprites.js";
import DollPictures, { getStepsStyle, isInFear } from "./DollPictures.jsx";

const FOLDER = getDollFolder("you", false);

function Frames() {
  return PLAYER_FRAMES.map((name, index) => (
    <StandingSprite
      key={name}
      name={name}
      className="scene-player-frame"
      isHidden={index !== 0}
      style={{ opacity: index === 0 ? 1 : HIDDEN }}
    />
  ));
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
        <DollPictures folder={FOLDER} index={0} />
      </g>
    </g>
  );
}

// The player trembles while the person who plays points at "Pull it" (face), like the other dolls, and raises the hands
// until the vote (isPicked). The vote needs a hand for the lever at once.
export default function Player({ isPicked, face, shadowFill }) {
  const { x, y } = PLAYER_ON_TRACK;
  return (
    <g className="scene-player" transform={`translate(${x} ${y})`}>
      <GroundShadow rx={86} ry={13} fill={shadowFill} />
      <g className={isInFear(face) ? "scene-tremble" : undefined} data-face={face}>
        {/* It takes the same steps as the doll in HandsUp. */}
        <g className={isPicked ? undefined : "scene-steps"} style={getStepsStyle(FOLDER, 0)}>
          <g className="scene-hands-down">
            <Frames />
          </g>
          {!isPicked && <HandsUp />}
        </g>
      </g>
    </g>
  );
}

// The frames of the current round, from the arms down to the lever pulled over. None when the lever stands alone.
function findFrames(root) {
  return [...root.querySelectorAll(".scene-round .scene-player-frame")];
}

// The player takes the lever and pulls it over: the frames play one after the other, and the signal turns green.
// root: the stage.
export function animatePull(root) {
  return playPictures(findFrames(root), [...PLAYER_FRAMES.keys()]);
}

// The lever goes back and the player lets go, after a vote that failed.
export function animatePullBack(root) {
  playPictures(findFrames(root), [...PLAYER_FRAMES.keys()], true).forEach((animation) =>
    animation.finished.then(
      () => animation.cancel(),
      () => {},
    ),
  );
}

// The tram hits the player on the track: his doll and the lever take the place of the painted frame. The whole group
// goes, and not its last frame: that one has the opacity of the pull already, and on a rewind Chrome showed only one of
// two such motions of the same element, so the player was there twice.
export function animatePlayerGone(root, hitMs) {
  return swapOpacity(root.querySelector(".scene-round .scene-player"), 0, hitMs);
}
