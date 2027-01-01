// What lies behind the tracks: the painting of the tram's place (backdrops.js). Its tiles stand side by side, as CSS
// backgrounds (scene.css), and the camera slides past them.
import { STAGE, TILE_WIDTH } from "../geometry.js";
import { toCssUrl } from "../pictures/cssPictures.js";
import { getBackdrop, getTileNumber, getTilePicture } from "./backdrops.js";

// number: of the tile in its painting, from 0. offset: -1 is left of this dilemma's tile, 0 is there, 1 is right of it.
// Both modes are in the style, and the browser loads only the one that scene.css uses.
function Tile({ backdrop, number, offset, isMirrored = false }) {
  return (
    <div
      className={`scene-tile ${isMirrored ? "is-mirrored" : ""}`}
      style={{
        left: `${((offset * TILE_WIDTH - STAGE.left) / STAGE.width) * 100}%`,
        "--day": toCssUrl(getTilePicture(backdrop, number, "day")),
        "--night": toCssUrl(getTilePicture(backdrop, number, "night")),
      }}
    />
  );
}

// The tiles of one painting at these offsets (see Tile). tile: this dilemma's, from 0. fade: "fades-out" or
// "fades-in" where it blends with another one.
function Land({ backdrop, tile, offsets, fade = "", children }) {
  return (
    <div className={`scene-land ${fade}`}>
      {children}
      {offsets.map((offset) => (
        <Tile
          key={offset}
          backdrop={backdrop}
          number={getTileNumber(tile, offset)}
          offset={offset}
        />
      ))}
    </div>
  );
}

// The land from the tile before to the next one. When another place lies before this one, it goes on into this tile
// and fades out there, while this one fades in.
function Lands({ backdrop, tile, tramBefore, hasNextTile }) {
  const offsets = hasNextTile ? [0, 1] : [0];
  if (!tramBefore) {
    // A wide, low window still shows a small part of the place before the first tile. The same picture lies there,
    // mirrored, so the land runs on and no other picture loads.
    return (
      <Land backdrop={backdrop} tile={tile} offsets={offsets}>
        <Tile backdrop={backdrop} number={tile} offset={-1} isMirrored />
      </Land>
    );
  }
  const before = getBackdrop(tramBefore);
  if (before === backdrop) {
    return <Land backdrop={backdrop} tile={tile} offsets={[-1, ...offsets]} />;
  }
  return (
    <div className="scene-blend">
      <Land backdrop={before} tile={tile} offsets={[-1, 0]} fade="fades-out" />
      <Land backdrop={backdrop} tile={tile} offsets={offsets} fade="fades-in" />
    </div>
  );
}

// trams: the tram of this round. While it fades in, the old one stands before it in the list (PaintedScene.jsx).
// onFaded: runs when the fade is over.
// tile: which tile of the painting this dilemma has, from 0. tramBefore: the tram of the round in the tile
// before, or null. After a crash or a change of the tram it can be another one.
// hasNextTile: after a vote the tram drives on to the next one, so it loads only then.
export default function Backdrop({ trams, onFaded, tile, tramBefore, hasNextTile }) {
  return (
    <div
      className={`scene-backdrops ${trams.length > 1 ? "is-fading" : ""}`}
      onAnimationEnd={onFaded}
    >
      {/* The key keeps the pictures of the old one on the page as they are. */}
      {trams.map((tram) => (
        <div key={tram} className="scene-backdrop">
          <Lands
            backdrop={getBackdrop(tram)}
            tile={tile}
            tramBefore={tramBefore}
            hasNextTile={hasNextTile}
          />
        </div>
      ))}
    </div>
  );
}
