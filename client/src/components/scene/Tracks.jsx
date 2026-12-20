// The tracks of the scene: painted track parts in an SVG, placed from geometry.js. A pull swings a short
// piece of the turnout from the main track to the lower one.
import { playPictures } from "./effects.js";
import {
  getStraightTracks,
  getTrackY,
  SWING_FRAMES,
  TRACK_END_X,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "./geometry.js";
import { Picture } from "./Sprite.jsx";
import { getSprite, HIDDEN, PLAYER_FRAMES } from "./sprites.js";

// The piece of straight track that repeats, for the defs of the SVG. id: the patternId of TileTracks.
export function TrackPattern({ id }) {
  const piece = getSprite("tracks/straight");
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={TRACK_PIECE_WIDTH} height={piece.height}>
      <image
        href={piece.href}
        width={TRACK_PIECE_WIDTH}
        height={piece.height}
        preserveAspectRatio="none"
      />
    </pattern>
  );
}

// A painted track part with its left edge at x, and its rails' middle line at railsY.
function TrackPart({ name, x, railsY }) {
  const sprite = getSprite(name);
  return (
    <image
      className="scene-sprite"
      href={sprite.href}
      x={x}
      y={railsY - sprite.railsY}
      width={sprite.width}
      height={sprite.height}
    />
  );
}

// The piece that swings. isSwung: it lies on the lower track. canSwing: the player can still pull the
// lever, so it needs all its pictures.
function Swing({ isSwung, canSwing }) {
  const shownName = isSwung ? SWING_FRAMES.at(-1) : SWING_FRAMES[0];
  const names = canSwing ? SWING_FRAMES : [shownName];
  return names.map((name) => (
    <Picture
      key={name}
      name={name}
      className="scene-swing"
      isHidden={name !== shownName}
      x={TURNOUT.left}
      y={getTrackY("top") - getSprite(name).railsY}
      style={{ opacity: name === shownName ? 1 : HIDDEN }}
    />
  ));
}

// The piece swings with the arm of the lever: it waits while the player reaches for it, and each step
// of the arm (Player.jsx) is a step of the piece. root: the stage. backward: the vote failed.
export function animateSwing(root, backward = false) {
  const pictures = [...root.querySelectorAll(".scene-tracks-now .scene-swing")];
  const waitingSteps = PLAYER_FRAMES.length - pictures.length;
  const order = PLAYER_FRAMES.map((_, step) => Math.max(0, step - waitingSteps));
  return playPictures(pictures, order, backward);
}

// The tracks of one tile: the straight tracks (one repeated image), the turnout, and after the
// vote the buffer stop at the end of the track the tram did not take. endSide: the track the tram
// took, or null before the vote. place: "now" for the tile of this round, where a pull swings
// the turnout. On a tile before it, the turnout stays as the round ended. x, y: where the tile lies on the
// stage. startX: where the main track starts on it.
export function TileTracks({ x, y, endSide, place, startX, patternId }) {
  const piece = getSprite("tracks/straight");
  const isNow = place === "now";
  const endedSide = { top: "bottom", bottom: "top" }[endSide];
  return (
    <g className={`scene-tracks-${place}`} transform={`translate(${x} ${y})`}>
      {getStraightTracks(endSide, startX).map((track) => (
        // The pattern starts at x 0 of the tile, so the sleepers of every track line up.
        <g key={`${track.y}-${track.from}`} transform={`translate(0 ${track.y - piece.railsY})`}>
          <rect
            className="scene-sprite"
            x={track.from}
            width={track.to - track.from}
            height={piece.height}
            fill={`url(#${patternId})`}
          />
        </g>
      ))}
      <TrackPart name="tracks/turnout" x={TURNOUT.left} railsY={getTrackY("top")} />
      <Swing isSwung={!isNow && endSide === "bottom"} canSwing={isNow} />
      {endedSide && (
        <TrackPart name="tracks/buffer-stop" x={TRACK_END_X} railsY={getTrackY(endedSide)} />
      )}
    </g>
  );
}
