// What lies behind the tracks: the city of the tram, or the hills (backdrops.js). Painted panorama tiles
// side by side, as CSS backgrounds (scene.css).
import { useState } from "react";
import { getBackdrop, getClouds, getTilePicture, TILE_COUNT } from "./backdrops.js";
import { STAGE, TILE_WIDTH } from "./geometry.js";
import { getPictureUrl } from "./sprites.js";
import { prefersReducedMotion } from "./timing.js";

// Both modes are in the style, and the browser loads only the one that scene.css uses.
function getTileStyle(backdrop, tile, place) {
  const [first, second] = getClouds(backdrop, tile);
  const getUrl = (theme) => `url("${getPictureUrl(getTilePicture(backdrop, tile, theme))}")`;
  return {
    left: `${((place * TILE_WIDTH - STAGE.left) / STAGE.width) * 100}%`,
    "--day": getUrl("light"),
    "--night": getUrl("dark"),
    "--cloud-1-left": first.left,
    "--cloud-1-width": first.width,
    "--cloud-1-height": first.height,
    "--cloud-2-left": second.left,
    "--cloud-2-width": second.width,
    "--cloud-2-height": second.height,
  };
}

// place: -1 is the tile before, 0 this dilemma's, 1 the next. tile: this dilemma's, from 0.
function Tile({ backdrop, tile, place }) {
  const number = (tile + place + TILE_COUNT) % TILE_COUNT;
  return <div className="scene-tile" style={getTileStyle(backdrop, number, place)} />;
}

// In a round with no tile before it, a wide, low window still shows a small part of that place. This
// tile's own picture lies there, mirrored, so the land runs on and no other picture loads.
function MirroredTile({ backdrop, tile }) {
  return <div className="scene-tile -scale-x-100" style={getTileStyle(backdrop, tile, -1)} />;
}

// tram: the tram of this round. When the front page gets another one, its backdrop blends in over the old
// one, which then goes. With reduced motion it changes at once.
// tile: which panorama tile this dilemma has, from 0. tramBefore: the tram of the round in the tile
// before, or null. After a crash it can be another city: its land stays there, and the new tram drives on
// into its own. The outer edges of all tiles are the same, so they join.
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
      {layers.map((layer) => (
        <div key={layer} className="scene-backdrop" onAnimationEnd={() => setOldBackdrop(backdrop)}>
          {tramBefore ? (
            <Tile backdrop={getBackdrop(tramBefore)} tile={tile} place={-1} />
          ) : (
            <MirroredTile backdrop={layer} tile={tile} />
          )}
          <Tile backdrop={layer} tile={tile} place={0} />
          {hasNextTile && <Tile backdrop={layer} tile={tile} place={1} />}
        </div>
      ))}
    </div>
  );
}
