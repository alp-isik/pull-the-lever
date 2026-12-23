// Loads the painted images of the scene before they show. One that does not load comes later by itself
// (missingPictures.js).
import { preload } from "react-dom";
import { getMode } from "../../../browser/mode.js";
import { BLADES } from "../geometry.js";
import {
  getBackdrop,
  getBorderPicture,
  getJoinWater,
  getTilePicture,
  hasBorderPillar,
} from "../land/backdrops.js";
import { loadPicture } from "./missingPictures.js";
import { getPictureUrl, getSprite, PLAYER_FRAMES, TRAM_VIEW_NAMES } from "./sprites.js";

function preloadSprites(names) {
  for (const name of names) {
    preload(getSprite(name).href, { as: "image" });
  }
}

// Starts to load the images that show in every dilemma while the Play page waits for its data: the
// waiting tram (a city of trams.js), the tracks, the player at the lever, and the levers on the
// answer cards. The backdrop loads with the scene, and its first tile in public/early.js.
export function preloadScene(tram) {
  preloadSprites([
    `tram/${tram}/view-0`,
    "tracks/straight",
    "tracks/turnout",
    ...BLADES.map(({ name }) => name),
    PLAYER_FRAMES[0],
    "lever/leave",
    "lever/pull",
  ]);
}

// Loads every view of the tram that takes over after a derail, so it is ready when it drives in.
export function preloadTram(tram) {
  preloadSprites(TRAM_VIEW_NAMES.map((view) => `tram/${tram}/${view}`));
}

// Loads the view of a tram that shows while it waits. Returns false when that fails.
export function loadTram(tram) {
  return loadPicture(getSprite(`tram/${tram}/${TRAM_VIEW_NAMES[0]}`).href);
}

// Loads what lies behind a tram, in the current mode: the land and its border. tile: from 0. tramBefore:
// the tram of the tile before, or null. When it is of another city, its water may need a quay end at the join
// (getJoinWater), and its border a pillar (hasBorderPillar). Returns false when that fails.
export async function loadBackdrop(tram, tile, tramBefore = null) {
  const mode = getMode();
  const backdrop = getBackdrop(tram);
  const pictures = [getTilePicture(backdrop, tile, mode), getBorderPicture(backdrop, mode)];
  if (tramBefore && getJoinWater(tramBefore, tram, tile)) {
    pictures.push(`water-end/${mode}`);
  }
  if (tramBefore && hasBorderPillar(tramBefore, backdrop)) {
    pictures.push(`borders/pillar/${mode}`);
  }
  const loaded = await Promise.all(pictures.map((name) => loadPicture(getPictureUrl(name))));
  return loaded.every(Boolean);
}

// On a very slow line, the game does not wait longer than this for pictures.
const PICTURES_LIMIT_MS = 10000;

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
