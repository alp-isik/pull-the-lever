// The single flowers in the grass of one tile (geometry.js: FLOWER_SPOTS). They get no grass blades in
// front of their base, because those hide their leaves and make each flower look like a tuft of grass.
// They lie on the ground under the tracks and the sprites. Like the backdrop, they are CSS backgrounds,
// so only the pictures of the current mode load (scene.css).
import { getTileNumber } from "./backdrops.js";
import { FLOWER_SPOTS, STAGE, TILE_WIDTH } from "./geometry.js";
import { getPictureUrl, getSprite } from "./sprites.js";

// A length in scene units, for CSS.
function toUnits(units) {
  return `calc(${units} * var(--unit))`;
}

// place: -1 is the tile before, 0 this dilemma's, 1 the next. tile: this dilemma's, from 0. y: how far
// the tile lies lower on the stage.
export default function Flowers({ tile, place, y }) {
  const tileLeft = place * TILE_WIDTH - STAGE.left;
  // The far ones first, so a near flower stands in front of them.
  const spots = [...FLOWER_SPOTS[getTileNumber(tile, place)]].sort((a, b) => a.y - b.y);
  return spots.map((spot) => {
    const folder = `flowers/${spot.flower}`;
    const sprite = getSprite(`${folder}/day`);
    const size = spot.size ?? 1;
    const width = sprite.width * size;
    const height = sprite.height * size;
    return (
      <div
        key={`${spot.x},${spot.y}`}
        className={`scene-flower ${spot.isMirrored ? "-scale-x-100" : ""}`}
        data-flower={spot.flower}
        style={{
          left: toUnits(tileLeft + spot.x - width / 2),
          top: toUnits(y + spot.y - height),
          width: toUnits(width),
          height: toUnits(height),
          "--day": `url("${sprite.href}")`,
          "--night": `url("${getPictureUrl(`${folder}/night`)}")`,
        }}
      />
    );
  });
}
