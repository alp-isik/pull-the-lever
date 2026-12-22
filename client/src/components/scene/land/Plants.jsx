// The plants in the grass of one tile, flowers and wild ones (plantSpots.js), each on a soft
// shadow. They get no grass blades in front of their foot, because those hide their leaves and make each one
// look like a tuft of grass. Like the backdrop, they are CSS backgrounds, so only the pictures of the current
// mode load (scene.css).
import { STAGE, TILE_WIDTH } from "../geometry.js";
import { getPictureUrl, getSprite } from "../pictures/sprites.js";
import { getStaging } from "../useStaging.js";
import { getTileNumber } from "./backdrops.js";
import { getPlantSpots } from "./plantSpots.js";

// The shadow reaches this far past the foot of a plant, and is this high for its width.
const SHADOW_REACH = 1.2;
const SHADOW_FLATNESS = 0.17;

// A length in scene units, for CSS.
function toUnits(units) {
  return `calc(${units} * var(--unit))`;
}

function Plant({ spot, left, y }) {
  const folder = `plants/${spot.plant}`;
  const sprite = getSprite(`${folder}/day`);
  const size = spot.size ?? 1;
  const width = sprite.width * size;
  const height = sprite.height * size;
  const shadowWidth = (sprite.footRight - sprite.footLeft) * size * SHADOW_REACH;
  const shadowHeight = shadowWidth * SHADOW_FLATNESS;
  const footMiddle = ((sprite.footLeft + sprite.footRight) / 2) * size;
  return (
    <div
      className={`scene-plant ${spot.isMirrored ? "-scale-x-100" : ""}`}
      data-plant={spot.plant}
      style={{
        left: toUnits(left + spot.x - width / 2),
        top: toUnits(y + spot.y - height),
        width: toUnits(width),
        height: toUnits(height),
      }}
    >
      <div
        className="scene-plant-shadow"
        style={{
          left: toUnits(footMiddle - shadowWidth / 2),
          top: toUnits(height - 2 - shadowHeight / 2),
          width: toUnits(shadowWidth),
          height: toUnits(shadowHeight),
        }}
      />
      <div
        className="scene-plant-picture"
        style={{
          "--day": `url("${sprite.href}")`,
          "--night": `url("${getPictureUrl(`${folder}/night`)}")`,
        }}
      />
    </div>
  );
}

// place: -1 is the tile before, 0 this dilemma's, 1 the next. tile: this dilemma's, from 0. y: how far the
// tile lies lower on the stage. part: "near", on the grass under the tracks and the sprites, or "far", on the
// band behind the main track. The far ones lie over the backdrop, because their tops reach up to the border,
// and under the tram and the dolls.
export default function Plants({ tile, place, y, part }) {
  const left = place * TILE_WIDTH - STAGE.left;
  // The far ones first, so a near plant stands in front of them.
  const spots = getPlantSpots(getTileNumber(tile, place), part, getStaging().name).sort(
    (a, b) => a.y - b.y,
  );
  return spots.map((spot) => <Plant key={`${spot.x},${spot.y}`} spot={spot} left={left} y={y} />);
}
