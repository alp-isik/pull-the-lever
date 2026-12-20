// The far hills of the scene: painted panorama tiles side by side, as CSS backgrounds (index.css).
import { STAGE, TILE_WIDTH } from "./geometry.js";

// How many panorama tiles there are. They loop: the last one joins the first.
export const TILE_COUNT = 3;

// A tile of the far hills, as a CSS background. place: -1 is the tile before, 0 this dilemma's,
// 1 the next.
function Tile({ tile, place }) {
  const number = (((tile + place) % TILE_COUNT) + TILE_COUNT) % TILE_COUNT;
  return (
    <div
      className={`scene-tile scene-tile-${number + 1}`}
      style={{ left: `${((place * TILE_WIDTH - STAGE.left) / STAGE.width) * 100}%` }}
    />
  );
}

// In a round with no tile before it, a wide, low window still shows a small part of that place. This
// tile's own picture lies there, mirrored, so the hills run on and no other picture loads.
function MirroredTile({ tile }) {
  return (
    <div
      className={`scene-tile scene-tile-${tile + 1} -scale-x-100`}
      style={{ left: `${((-TILE_WIDTH - STAGE.left) / STAGE.width) * 100}%` }}
    />
  );
}

// tile: which panorama tile this dilemma has, from 0. hasTileBefore: the tram comes from the tile
// before. hasNextTile: after a vote the tram drives on to the next one, so it loads only then.
export default function Hills({ tile, hasTileBefore, hasNextTile }) {
  return (
    <>
      {hasTileBefore ? <Tile tile={tile} place={-1} /> : <MirroredTile tile={tile} />}
      <Tile tile={tile} place={0} />
      {hasNextTile && <Tile tile={tile} place={1} />}
    </>
  );
}
