// What lies behind the tracks: the city of the tram, or the hills (backdrops.js). Painted panorama tiles
// side by side, as CSS backgrounds (scene.css).
import { useState } from "react";
import sizes from "../../../assets/scene/sizes.json";
import { BORDER_FOOT, STAGE, TILE_WIDTH } from "../geometry.js";
import { prefersReducedMotion } from "../motion/timing.js";
import { getPictureUrl, getSprite } from "../pictures/sprites.js";
import {
  getBackdrop,
  getBorderPicture,
  getJoinWater,
  getMovingParts,
  getTileNumber,
  getTilePicture,
  hasBorderPillar,
} from "./backdrops.js";

// Both modes are in the style, and the browser loads only the one that scene.css uses.
function getTileStyle(backdrop, tile, place) {
  const getUrl = (picture) => `url("${getPictureUrl(picture)}")`;
  return {
    left: `${((place * TILE_WIDTH - STAGE.left) / STAGE.width) * 100}%`,
    "--day": getUrl(getTilePicture(backdrop, tile, "light")),
    "--night": getUrl(getTilePicture(backdrop, tile, "dark")),
    "--border-day": getUrl(getBorderPicture(backdrop, "light")),
    "--border-night": getUrl(getBorderPicture(backdrop, "dark")),
  };
}

// What moves in a tile: the sails of the mill, which turn, and a sheep, whose picture with its head up shows from time
// to time over the one of the tile (scene.css).
function MovingParts({ backdrop, tile }) {
  const toUnits = (units) => `calc(${units} * var(--unit))`;
  return getMovingParts(backdrop, tile).map(({ name, kind, left, top, width, height }) => (
    <div
      key={name}
      className={`scene-moving is-${kind}`}
      style={{
        left: toUnits(left),
        top: toUnits(top),
        width: toUnits(width),
        height: toUnits(height),
        "--day": `url("${getPictureUrl(`moving/${name}/day`)}")`,
        "--night": `url("${getPictureUrl(`moving/${name}/night`)}")`,
      }}
    />
  ));
}

// place: -1 is the tile before, 0 this dilemma's, 1 the next. tile: this dilemma's, from 0.
function Tile({ backdrop, tile, place }) {
  const number = getTileNumber(tile, place);
  return (
    <div className="scene-tile" style={getTileStyle(backdrop, number, place)}>
      <MovingParts backdrop={backdrop} tile={number} />
    </div>
  );
}

// In a round with no tile before it, a wide, low window still shows a small part of that place. This
// tile's own picture lies there, mirrored, so the land runs on and no other picture loads.
function MirroredTile({ backdrop, tile }) {
  return (
    <div className="scene-tile is-mirrored" style={getTileStyle(backdrop, tile, -1)}>
      <MovingParts backdrop={backdrop} tile={tile} />
    </div>
  );
}

// The quay end over the join of the tile before and this one, when only one of them has water there
// (getJoinWater). Its picture closes water on its left, so for water in this tile it is mirrored.
function JoinEnd({ side }) {
  const { href, width, height } = getSprite("water-end/day");
  return (
    <div
      className={`scene-join-end ${side === "this" ? "-scale-x-100" : ""}`}
      style={{
        left: `calc(${-STAGE.left - width / 2} * var(--unit))`,
        width: `calc(${width} * var(--unit))`,
        height: `calc(${height} * var(--unit))`,
        "--day": `url("${href}")`,
        "--night": `url("${getPictureUrl("water-end/night")}")`,
      }}
    />
  );
}

// The stone pillar on the join of the tile before and this one, when their borders differ
// (hasBorderPillar). Its foot stands on the foot of the borders.
function BorderPillar() {
  const { width, height, foot } = sizes.borderPillar;
  return (
    <div
      className="scene-border-pillar"
      style={{
        left: `calc(${-STAGE.left - width / 2} * var(--unit))`,
        top: `calc(${BORDER_FOOT - foot} * var(--unit))`,
        width: `calc(${width} * var(--unit))`,
        height: `calc(${height} * var(--unit))`,
        "--day": `url("${getPictureUrl("borders/pillar/day")}")`,
        "--night": `url("${getPictureUrl("borders/pillar/night")}")`,
      }}
    />
  );
}

// tram: the tram of this round. When the player changes it, its backdrop blends in over the old one, which
// then goes. With reduced motion it changes at once.
// tile: which panorama tile this dilemma has, from 0. tramBefore: the tram of the round in the tile
// before, or null. After a crash or a change of the tram it can be another city: its land stays there, and
// the tram of now has its own. The outer edges of all tiles are the same, so they join, apart from the water of a city: a
// quay end closes it where the other tile has land there, and a pillar stands between two borders.
// hasNextTile: after a vote the tram drives on to the next one, so it loads only then.
export default function Backdrop({ tram, tile, tramBefore, hasNextTile }) {
  const backdrop = getBackdrop(tram);
  const [oldBackdrop, setOldBackdrop] = useState(backdrop);
  const isBlending = oldBackdrop !== backdrop && !prefersReducedMotion();
  if (oldBackdrop !== backdrop && !isBlending) {
    setOldBackdrop(backdrop);
  }
  // The key keeps the pictures of the old one on the page as they are.
  const layers = isBlending ? [oldBackdrop, backdrop] : [backdrop];
  return (
    <div className={`scene-backdrops ${isBlending ? "is-blending" : ""}`}>
      {layers.map((layer) => {
        const joinWater = tramBefore ? getJoinWater(tramBefore, layer, tile) : null;
        return (
          <div
            key={layer}
            className="scene-backdrop"
            onAnimationEnd={() => setOldBackdrop(backdrop)}
          >
            {tramBefore ? (
              <Tile backdrop={getBackdrop(tramBefore)} tile={tile} place={-1} />
            ) : (
              <MirroredTile backdrop={layer} tile={tile} />
            )}
            <Tile backdrop={layer} tile={tile} place={0} />
            {hasNextTile && <Tile backdrop={layer} tile={tile} place={1} />}
            {joinWater && <JoinEnd side={joinWater} />}
            {tramBefore && hasBorderPillar(tramBefore, layer) && <BorderPillar />}
          </div>
        );
      })}
    </div>
  );
}
