// Which place lies behind a tram: its own city, or a small old town for the tram of the countryside. A place is one
// long painting, a folder in assets/scene/backdrops/.

// A painting has this many tiles. They loop: the last one joins the first.
const TILE_COUNT = 3;

// The number of the tile at an offset: -1 is the tile before, 0 this dilemma's, 1 the next. tile: this
// dilemma's, from 0.
export function getTileNumber(tile, offset) {
  return (tile + offset + TILE_COUNT) % TILE_COUNT;
}

export function getBackdrop(tram) {
  return tram === "countryside" ? "town" : tram;
}

// The picture of a tile, in the folder assets/scene/. mode: "day" or "night".
export function getTilePicture(backdrop, tile, mode) {
  return `backdrops/${backdrop}/${mode}-${tile + 1}`;
}
