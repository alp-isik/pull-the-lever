// Which backdrop lies behind a tram: the panorama of its own city, or the hills for a city without one. A
// backdrop is a folder in assets/scene/backdrops/, made by scripts/art/cut-backdrops.js.
// Plain JavaScript without React, so the build and the tests can run it without a browser.
import sizes from "../../assets/scene/sizes.json" with { type: "json" };

// How many panorama tiles a backdrop has. They loop: the last one joins the first.
export const TILE_COUNT = 3;

// The number of the tile at place: -1 the tile before, 0 this dilemma's, 1 the next. tile: this
// dilemma's, from 0.
export function getTileNumber(tile, place) {
  return (tile + place + TILE_COUNT) % TILE_COUNT;
}

export function getBackdrop(tram) {
  return tram in sizes.backdrops ? tram : "hills";
}

// After a derail, the tile before this dilemma's tile can be of another backdrop. Where only one of the
// two has water at their join, a quay end closes it (Backdrop.jsx). Returns the side of the join with the
// water: "before" or "this", or null when both have water there, or neither. tile: this dilemma's, from 0.
export function getJoinWater(tramBefore, tram, tile) {
  const before = sizes.backdrops[getBackdrop(tramBefore)][getTileNumber(tile, -1)].water.right;
  const here = sizes.backdrops[getBackdrop(tram)][tile].water.left;
  if (before === here) {
    return null;
  }
  return before ? "before" : "this";
}

// After a derail, the tile before can be of another backdrop with another border. Then a stone pillar
// stands on their join (Backdrop.jsx), so each border ends against it.
export function hasBorderPillar(tramBefore, backdrop) {
  return getBackdrop(tramBefore) !== backdrop;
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

// The picture of the border between a tile and the grass band, in the folder assets/scene/. Tiles with the
// same border share one picture. theme: "light" or "dark".
export function getBorderPicture(backdrop, tile, theme) {
  const mode = theme === "dark" ? "night" : "day";
  return `borders/${backdrop}/${mode}-${sizes.backdrops[backdrop][tile].border}`;
}
