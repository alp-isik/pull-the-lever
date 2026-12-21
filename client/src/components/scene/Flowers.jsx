// The flower clumps in the grass of one tile (geometry.js: FLOWER_SPOTS), each with short grass blades
// in front of its base (GrassFringe.jsx). They lie on the ground under the tracks and the sprites. Like
// the backdrop, they are CSS backgrounds, so only the pictures of the current mode load (scene.css).
import { Fragment } from "react";
import { getTileNumber } from "./backdrops.js";
import { FLOWER_SPOTS, STAGE, TILE_WIDTH } from "./geometry.js";
import { getStripFolder } from "./GrassFringe.jsx";
import { getPictureUrl, getSprite } from "./sprites.js";

// The blades in front of a clump are this share of their height in front of a doll, so the small clump
// still shows, and this share of its width.
const GRASS_HEIGHT_SHARE = 0.6;
const GRASS_WIDTH_SHARE = 0.9;

// A length in scene units, for CSS.
function toUnits(units) {
  return `calc(${units} * var(--unit))`;
}

// place: -1 is the tile before, 0 this dilemma's, 1 the next. tile: this dilemma's, from 0. y: how far
// the tile lies lower on the stage.
export default function Flowers({ tile, place, y }) {
  const tileLeft = place * TILE_WIDTH - STAGE.left;
  // The far ones first, so a near clump and its grass stand in front of them.
  const spots = [...FLOWER_SPOTS[getTileNumber(tile, place)]].sort((a, b) => a.y - b.y);
  return spots.map((spot) => {
    const folder = `flowers/${spot.flower}`;
    const sprite = getSprite(`${folder}/day`);
    const size = spot.size ?? 1;
    const width = sprite.width * size;
    const height = sprite.height * size;
    const grassWidth = width * GRASS_WIDTH_SHARE;
    // All of them have the same strip: it is small, so no one sees a copy, and only one picture loads.
    const grassFolder = getStripFolder(grassWidth, 0);
    const grass = getSprite(`${grassFolder}/day`);
    return (
      <Fragment key={`${spot.x},${spot.y}`}>
        <div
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
        <div
          className="scene-flower-grass"
          style={{
            left: toUnits(tileLeft + spot.x - grassWidth / 2),
            top: toUnits(y + spot.y - grass.baseY * GRASS_HEIGHT_SHARE),
            width: toUnits(grassWidth),
            height: toUnits(grass.height * GRASS_HEIGHT_SHARE),
            "--day": `url("${grass.href}")`,
            "--night": `url("${getPictureUrl(`${grassFolder}/night`)}")`,
          }}
        />
      </Fragment>
    );
  });
}
