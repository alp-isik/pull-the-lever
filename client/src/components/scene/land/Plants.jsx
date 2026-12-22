// The plants in the grass of one tile (plantSpots.js). Each picture has its shadow and the blades of grass around its
// foot in it (scripts/art/cut/plants.js). Like the backdrop, they are CSS backgrounds, so only the pictures of the
// current mode load (scene.css).
import { useState } from "react";
import { STAGE, TILE_WIDTH } from "../geometry.js";
import { getPictureUrl, getSprite } from "../pictures/sprites.js";
import { getStaging } from "../useStaging.js";
import { getPlants } from "./plantSpots.js";

// A length in scene units, for CSS.
function toUnits(units) {
  return `calc(${units} * var(--unit))`;
}

// isNew: it grows out of the grass now.
function Plant({ plant, x, y, size, left, top, isNew }) {
  const folder = `plants/${plant}`;
  const sprite = getSprite(`${folder}/day`);
  const [width, height] = [sprite.width * size, sprite.height * size];
  const [footX, footY] = [sprite.footX * size, sprite.footY * size];
  const [bodyLeft, bodyRight] = [sprite.bodyLeft * size, sprite.bodyRight * size];
  return (
    <div
      className={`scene-plant ${isNew ? "is-new" : ""}`}
      data-plant={plant}
      style={{
        "--plant-row": y,
        "--plant-height": toUnits(footY),
        left: toUnits(left + x - footX + bodyLeft),
        top: toUnits(top + y - footY),
        width: toUnits(bodyRight - bodyLeft),
      }}
    >
      <div
        className="scene-plant-picture"
        style={{
          "--plant-height": toUnits(height),
          "--day": `url("${sprite.href}")`,
          "--night": `url("${getPictureUrl(`${folder}/night`)}")`,
          left: toUnits(-bodyLeft),
          width: toUnits(width),
          transformOrigin: `${(footX / width) * 100}% ${(footY / height) * 100}%`,
        }}
      />
    </div>
  );
}

// tile, place, tram, part: see getPlants. y: how far the tile lies lower on the stage. The far plants lie over the
// backdrop, because their tops reach up to the border, and under the tram and the dolls.
export default function Plants({ tile, place, tram, y, part }) {
  // After a click on the tram, another place lies behind the tracks, and its flowers come up.
  const [firstTram] = useState(tram);
  return getPlants({ tile, place, tram, part, staging: getStaging().name }).map((plant) => (
    <Plant
      key={`${plant.plant},${plant.x},${plant.y}`}
      {...plant}
      left={place * TILE_WIDTH - STAGE.left}
      top={y}
      isNew={tram !== firstTram && plant.isOfPlace}
    />
  ));
}
