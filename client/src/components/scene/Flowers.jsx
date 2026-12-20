// The flower clumps in the grass of one tile (geometry.js: FLOWER_SPOTS). They lie on the ground under
// the tracks and the sprites. Like the backdrop, they are CSS backgrounds, so only the pictures of the
// current mode load (scene.css).
import { TILE_COUNT } from "./backdrops.js";
import { FLOWER_SPOTS, STAGE, TILE_WIDTH } from "./geometry.js";
import { getPictureUrl, getSprite } from "./sprites.js";

// A length in scene units, for CSS.
function toUnits(units) {
  return `calc(${units} * var(--unit))`;
}

// place: -1 is the tile before, 0 this dilemma's, 1 the next. tile: this dilemma's, from 0. y: how far
// the tile lies lower on the stage.
export default function Flowers({ tile, place, y }) {
  const number = (tile + place + TILE_COUNT) % TILE_COUNT;
  const tileLeft = place * TILE_WIDTH - STAGE.left;
  return FLOWER_SPOTS[number].map((spot) => {
    const { width, height } = getSprite(`flowers/${spot.flower}/day`);
    return (
      <div
        key={spot.x}
        className={`scene-flower ${spot.isMirrored ? "-scale-x-100" : ""}`}
        data-flower={spot.flower}
        style={{
          left: toUnits(tileLeft + spot.x - width / 2),
          top: toUnits(y + spot.y - height),
          width: toUnits(width),
          height: toUnits(height),
          "--day": `url("${getPictureUrl(`flowers/${spot.flower}/day`)}")`,
          "--night": `url("${getPictureUrl(`flowers/${spot.flower}/night`)}")`,
        }}
      />
    );
  });
}
