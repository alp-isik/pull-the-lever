// The tracks of the scene: painted track parts in an SVG, placed from geometry.js. A pull turns the
// two switch blades of the turnout, so they lead to the lower track. Grass grows along the edges of
// the gravel: a picture over each part, as big as it is (scripts/art/paint/grass-blades.js), with a night
// picture like the ground's. On the Play page they load with the pictures for after a hit, when the player first
// points at an answer (usePictureOrder.js), so the first dilemma stays light.
import { useContext } from "react";
import useTheme from "../../../browser/useTheme.js";
import {
  BLADES,
  getBladeTurn,
  getStraightTracks,
  getTrackY,
  SHADE_ROOM,
  TRACK_END_X,
  TRACK_GRASS_PIECES,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "../geometry.js";
import { playSteps } from "../motion/effects.js";
import { Picture } from "../pictures/Sprite.jsx";
import { getPictureUrl, getSprite, PicturesToLoad, PLAYER_FRAMES } from "../pictures/sprites.js";

// The name of the grass picture over a track part, in this mode.
function getGrassName(part, mode) {
  return `grass-blades/${part}/${mode === "dark" ? "night" : "day"}`;
}

// A picture that repeats along the straight tracks, for the defs of the SVG. pieces: how many straight
// pieces of track it is wide. room: how far it reaches above and below the track.
function PiecePattern({ id, name, href, pieces = 1, room = 0 }) {
  const piece = getSprite("tracks/straight");
  const width = TRACK_PIECE_WIDTH * pieces;
  const height = piece.height + 2 * room;
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={width} height={height}>
      <image
        href={href ?? getSprite(name).href}
        width={width}
        height={height}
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
// picture of the same size, such as its grass. room: how far that one reaches above and below the part.
function TrackPart({ name, x, railsY, href, room = 0, className = "scene-sprite" }) {
  const sprite = getSprite(name);
  return (
    <image
      className={className}
      href={href ?? sprite.href}
      x={x}
      y={railsY - sprite.railsY - room}
      width={sprite.width}
      height={sprite.height + 2 * room}
    />
  );
}

// The soft shade on the grass around the buffer stop: it also reaches past its end.
function BufferStopShade({ railsY }) {
  const sprite = getSprite("tracks/buffer-stop");
  return (
    <image
      href={getPictureUrl("ground/shade/buffer-stop")}
      x={TRACK_END_X}
      y={railsY - sprite.railsY - SHADE_ROOM}
      width={sprite.width + SHADE_ROOM}
      height={sprite.height + 2 * SHADE_ROOM}
      preserveAspectRatio="none"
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

// The straight tracks of a tile, each filled with a pattern. The pattern starts at x 0 of the tile, so the
// sleepers of every track line up. endSide, startX: see TileTracks. room: how far the pattern reaches above and
// below the track.
function StraightTracks({ endSide, startX, className, patternId, room = 0 }) {
  const piece = getSprite("tracks/straight");
  return getStraightTracks(endSide, startX).map((track) => (
    <g key={`${track.y}-${track.from}`} transform={`translate(0 ${track.y - piece.railsY - room})`}>
      <rect
        className={className}
        x={track.from}
        width={track.to - track.from}
        height={piece.height + 2 * room}
        fill={`url(#${patternId})`}
      />
    </g>
  ));
}

// The side whose track ends at a buffer stop: the one the tram did not take, or undefined before the vote.
function getEndedSide(endSide) {
  return { top: "bottom", bottom: "top" }[endSide];
}

// The soft shade on the grass around the tracks of tiles. It lies under the plants, so it is a layer of its own
// (PaintedScene.jsx). tiles: { place, x, y, endSide, startX } of each, see TileTracks. patternId: an ID for its
// pattern.
export function TrackShades({ tiles, patternId }) {
  return (
    <>
      <defs>
        <PiecePattern
          id={patternId}
          href={getPictureUrl("ground/shade/straight")}
          room={SHADE_ROOM}
        />
      </defs>
      {tiles.map(({ place, x, y, endSide, startX }) => (
        <g key={place} transform={`translate(${x} ${y})`}>
          <StraightTracks
            endSide={endSide}
            startX={startX}
            patternId={patternId}
            room={SHADE_ROOM}
          />
          <TrackPart
            name="tracks/turnout"
            x={TURNOUT.left}
            railsY={getTrackY("top")}
            href={getPictureUrl("ground/shade/turnout")}
            room={SHADE_ROOM}
            className=""
          />
          {endSide && <BufferStopShade railsY={getTrackY(getEndedSide(endSide))} />}
        </g>
      ))}
    </>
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
  const isNow = place === "now";
  const endedSide = getEndedSide(endSide);
  const straightTracks = { endSide, startX };
  return (
    <g className={`scene-tracks-${place}`} transform={`translate(${x} ${y})`}>
      <StraightTracks {...straightTracks} className="scene-sprite" patternId={patternId} />
      <TrackPart name="tracks/turnout" x={TURNOUT.left} railsY={getTrackY("top")} />
      <Blades isSet={!isNow && endSide === "bottom"} />
      {hasGrass && (
        <>
          <StraightTracks {...straightTracks} className="scene-grass" patternId={grassPatternId} />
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
      {endedSide && hasGrass && (
        <TrackPart
          name="tracks/buffer-stop"
          x={TRACK_END_X}
          railsY={getTrackY(endedSide)}
          href={getSprite(getGrassName("tracks/buffer-stop", mode)).href}
          className="scene-grass"
        />
      )}
    </g>
  );
}
