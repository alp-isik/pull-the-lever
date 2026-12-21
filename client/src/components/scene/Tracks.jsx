// The tracks of the scene: painted track parts in an SVG, placed from geometry.js. A pull turns the
// two switch blades of the turnout, so they lead to the lower track. Grass grows along the edges of
// the gravel: a picture over each part, as big as it is (scripts/art/grass-blades.js), with a night
// picture like the ground's. On the Play page they load with the pictures for after a hit, when the player first
// points at an answer (usePictureOrder.js), so the first dilemma stays light.
import { useContext } from "react";
import useTheme from "../../browser/useTheme.js";
import { playSteps } from "./effects.js";
import {
  BLADES,
  getBladeTurn,
  getStraightTracks,
  getTrackY,
  TRACK_END_X,
  TRACK_GRASS_PIECES,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "./geometry.js";
import { Picture } from "./Sprite.jsx";
import { getSprite, PicturesToLoad, PLAYER_FRAMES } from "./sprites.js";

// The name of the grass picture over a track part, in this mode.
function getGrassName(part, mode) {
  return `grass-blades/${part}/${mode === "dark" ? "night" : "day"}`;
}

// A picture that repeats along the straight tracks, for the defs of the SVG. pieces: how many straight
// pieces of track it is wide.
function PiecePattern({ id, name, pieces = 1 }) {
  const piece = getSprite("tracks/straight");
  const width = TRACK_PIECE_WIDTH * pieces;
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={width} height={piece.height}>
      <image
        href={getSprite(name).href}
        width={width}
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
      {hasGrass && (
        <PiecePattern
          id={grassId}
          name={getGrassName("tracks/straight", mode)}
          pieces={TRACK_GRASS_PIECES}
        />
      )}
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

// How far the blades are on their way at each picture of the player (PLAYER_FRAMES): they wait while
// the player reaches for the lever, and turn with the arm in its last pictures.
const ARM_STEPS = 4;
const BLADE_SHARES = PLAYER_FRAMES.map(
  (_, step) => Math.max(0, step - (PLAYER_FRAMES.length - 1 - ARM_STEPS)) / ARM_STEPS,
);

// The two switch blades, each turned on its heel. isSet: they lie for the lower track.
function Blades({ isSet }) {
  return BLADES.map((blade) => {
    const [heelX, heelY] = blade.heel;
    return (
      <g key={blade.name} transform={`translate(${heelX} ${heelY})`}>
        <g
          className="scene-blade"
          data-blade={blade.name}
          style={{ transform: getBladeTurn(blade, isSet ? 1 : 0) }}
        >
          <Picture
            name={blade.name}
            x={TURNOUT.left - heelX}
            y={getTrackY("top") - getSprite(blade.name).railsY - heelY}
          />
        </g>
      </g>
    );
  });
}

// The blades turn with the arm of the lever, in the same steps. root: the stage. backward: the vote
// failed.
export function animateBlades(root, backward = false) {
  return BLADES.map((blade) =>
    playSteps(
      root.querySelector(`.scene-tracks-now [data-blade="${blade.name}"]`),
      BLADE_SHARES.map((share) => ({ transform: getBladeTurn(blade, share) })),
      backward,
    ),
  );
}

// The tracks of one tile: the straight tracks (one repeated image), the turnout, and after the
// vote the buffer stop at the end of the track the tram did not take. endSide: the track the tram
// took, or null before the vote. place: "now" for the tile of this round, where a pull turns
// the blades. On a tile before it, the turnout stays as the round ended. x, y: where the tile lies on the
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
      <Blades isSet={!isNow && endSide === "bottom"} />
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
