// Which backdrop lies behind a tram: the panorama of its own city, or the hills for a city without one. A
// backdrop is a folder in assets/scene/backdrops/, made from BACKDROPS in scripts/art/sheet-map.js.
// Plain JavaScript without React, so the build and the tests can run it without a browser.
import sizes from "../../assets/scene/sizes.json" with { type: "json" };

// How many panorama tiles a backdrop has. They loop: the last one joins the first.
export const TILE_COUNT = 3;

export function getBackdrop(tram) {
  return tram in sizes.backdrops ? tram : "hills";
}

// The boxes around the 2 clouds of a tile, in scene units, from the top of the tile. tile: from 0.
export function getClouds(backdrop, tile) {
  return sizes.backdrops[backdrop][tile].clouds;
}

// The picture of a tile, in the folder assets/scene/. theme: "light" or "dark".
export function getTilePicture(backdrop, tile, theme) {
  const mode = theme === "dark" ? "night" : "day";
  return `backdrops/${backdrop}/${mode}-${tile + 1}`;
}
