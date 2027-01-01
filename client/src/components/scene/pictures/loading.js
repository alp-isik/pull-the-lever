// Loads the painted images of the scene before they show. One that does not load comes later by itself
// (missingPictures.js).
import { preload } from "react-dom";
import { getPictureMode } from "../../../browser/mode.js";
import { BLADES } from "../geometry.js";
import { getBackdrop, getTilePicture } from "../land/backdrops.js";
import { loadPicture } from "./missingPictures.js";
import { getPictureUrl, getSprite, TRAM_VIEW_NAMES } from "./sprites.js";

function preloadSprites(names) {
  for (const name of names) {
    preload(getSprite(name).href, { as: "image" });
  }
}

// Starts to load the images that show in every dilemma while the Play page waits for its data: the waiting tram (a city
// of trams.js), the tracks, the lever, and those on the answer cards. The backdrop loads with the scene.
// The pages call it at every draw: React asks for each picture only once.
export function preloadScene(tram) {
  preloadSprites([
    `tram/${tram}/view-0`,
    "tracks/straight",
    "tracks/turnout",
    ...BLADES.map(({ name }) => name),
    "turnout-lever/box",
    "turnout-lever/arm",
    "lever/leave",
    "lever/pull",
  ]);
}

// Loads every picture of a tram, so it can drive as soon as it is there. Returns false when that fails.
export async function loadTram(tram) {
  const names = [...TRAM_VIEW_NAMES, "wreck"].map((view) => `tram/${tram}/${view}`);
  const loaded = await Promise.all(names.map((name) => loadPicture(getSprite(name).href)));
  return loaded.every(Boolean);
}

// Loads what lies behind a tram, in the current mode. tile: from 0. tramBefore: the tram of the tile before, or null.
// Its place goes on into this tile when it is another one (Backdrop.jsx). Returns false when that fails.
export async function loadBackdrop(tram, tile, tramBefore = null) {
  const mode = getPictureMode();
  const places = new Set([tram, tramBefore ?? tram].map(getBackdrop));
  const loaded = await Promise.all(
    [...places].map((place) => loadPicture(getPictureUrl(getTilePicture(place, tile, mode)))),
  );
  return loaded.every(Boolean);
}

// On a very slow line, the game does not wait longer than this for pictures.
export const PICTURES_LIMIT_MS = 10000;

// Waits for pictures, but not longer than that.
export function waitForPictures(loadings) {
  const limit = new Promise((resolve) => setTimeout(resolve, PICTURES_LIMIT_MS));
  return Promise.race([Promise.all(loadings), limit]);
}

// Waits until all these pictures have loaded, or for the limit. names: see getPictureUrl.
export function loadPictures(names) {
  return waitForPictures(names.map((name) => loadPicture(getPictureUrl(name))));
}

// Asks for pictures that show later, after the ones that show now.
export function preloadPictures(names) {
  for (const name of names) {
    preload(getPictureUrl(name), { as: "image", fetchPriority: "low" });
  }
}

// Waits until every sprite that the scene on the page asks for now has loaded. The game does not
// wait for one that fails or gives no answer in time: it shows when it is there.
export function waitForSprites() {
  const images = [...document.querySelectorAll(".scene-stage image[href]")];
  const hrefs = new Set(images.map((image) => image.href.baseVal));
  return waitForPictures([...hrefs].map(loadPicture));
}
