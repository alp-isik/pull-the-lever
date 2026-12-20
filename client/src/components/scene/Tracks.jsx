// The tracks of the scene: painted track parts in an SVG, placed from geometry.js.
import {
  getStraightTracks,
  getTrackY,
  TRACK_END_X,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "./geometry.js";
import { getSprite } from "./sprites.js";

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

// The tracks of one tile: the straight tracks (one repeated image), the turnout, and after the
// vote the buffer stop at the end of the track the tram did not take. endSide: the track the tram
// took, or null before the vote. x, y: where the tile lies on the stage. startX: where the main track
// starts on it.
export function TileTracks({ x, y, endSide, startX, patternId }) {
  const piece = getSprite("tracks/straight");
  const endedSide = { top: "bottom", bottom: "top" }[endSide];
  return (
    <g transform={`translate(${x} ${y})`}>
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
      {endedSide && (
        <TrackPart name="tracks/buffer-stop" x={TRACK_END_X} railsY={getTrackY(endedSide)} />
      )}
    </g>
  );
}
