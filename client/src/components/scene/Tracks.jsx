// The tracks of the scene: painted track parts in an SVG, placed from geometry.js. A pull swings a short
// piece of the turnout from the main track to the lower one. Grass blades grow along the edges of the
// gravel: a picture over each part, as big as it is (scripts/art/grass-blades.js), with a night picture
// like the ground's. On the Play page they load with the pictures for after a hit, when the player first
// points at an answer (usePictureOrder.js), so the first dilemma stays light.
import { useContext } from "react";
import useTheme from "../../browser/useTheme.js";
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
import { getSprite, HIDDEN, PicturesToLoad, PLAYER_FRAMES } from "./sprites.js";

// The name of the grass picture over a track part, in this mode.
function getGrassName(part, mode) {
  return `grass-blades/${part}/${mode === "dark" ? "night" : "day"}`;
}

// A picture that repeats as the straight piece of track, for the defs of the SVG.
function PiecePattern({ id, name }) {
  const piece = getSprite("tracks/straight");
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={TRACK_PIECE_WIDTH} height={piece.height}>
      <image
        href={getSprite(name).href}
        width={TRACK_PIECE_WIDTH}
        height={piece.height}
        preserveAspectRatio="none"
      />
    </pattern>
  );
}

// The piece of straight track that repeats, and the grass along its edges, for the defs of the SVG.
// id, grassId: the patternId and the grassPatternId of TileTracks.
export function TrackPattern({ id, grassId }) {
  const mode = useTheme();
  const hasGrass = useContext(PicturesToLoad) === "all";
  return (
    <>
      <PiecePattern id={id} name="tracks/straight" />
      {hasGrass && <PiecePattern id={grassId} name={getGrassName("tracks/straight", mode)} />}
    </>
  );
}

// A painted track part with its left edge at x, and its rails' middle line at railsY. href: another
// picture of the same size, such as its grass.
function TrackPart({ name, x, railsY, href, className = "scene-sprite" }) {
  const sprite = getSprite(name);
  return (
    <image
      className={className}
      href={href ?? sprite.href}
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
// stage. startX: where the main track starts on it. patternId, grassPatternId: the ids of TrackPattern.
export function TileTracks({ x, y, endSide, place, startX, patternId, grassPatternId }) {
  const mode = useTheme();
  const hasGrass = useContext(PicturesToLoad) === "all";
  const piece = getSprite("tracks/straight");
  const isNow = place === "now";
  const endedSide = { top: "bottom", bottom: "top" }[endSide];
  const straightTracks = getStraightTracks(endSide, startX);
  // The pattern starts at x 0 of the tile, so the sleepers of every track line up.
  const drawStraight = (className, id) =>
    straightTracks.map((track) => (
      <g key={`${track.y}-${track.from}`} transform={`translate(0 ${track.y - piece.railsY})`}>
        <rect
          className={className}
          x={track.from}
          width={track.to - track.from}
          height={piece.height}
          fill={`url(#${id})`}
        />
      </g>
    ));
  return (
    <g className={`scene-tracks-${place}`} transform={`translate(${x} ${y})`}>
      {drawStraight("scene-sprite", patternId)}
      <TrackPart name="tracks/turnout" x={TURNOUT.left} railsY={getTrackY("top")} />
      <Swing isSwung={!isNow && endSide === "bottom"} canSwing={isNow} />
      {hasGrass && (
        <>
          {drawStraight("scene-grass", grassPatternId)}
          <TrackPart
            name="tracks/turnout"
            x={TURNOUT.left}
            railsY={getTrackY("top")}
            href={getSprite(getGrassName("tracks/turnout", mode)).href}
            className="scene-grass"
          />
        </>
      )}
      {endedSide && (
        <TrackPart name="tracks/buffer-stop" x={TRACK_END_X} railsY={getTrackY(endedSide)} />
      )}
    </g>
  );
}
