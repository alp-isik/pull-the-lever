// The painted images of the scene (made by scripts/art/cut-sprites.js), with their size in scene units.
import { createContext } from "react";
import { preload } from "react-dom";
import sizes from "../../../assets/scene/sizes.json";
import { BLADES } from "../geometry.js";
import {
  getBackdrop,
  getBorderPicture,
  getJoinWater,
  getTilePicture,
  hasBorderPillar,
} from "../land/backdrops.js";

// Vite gives each file a URL with a hash of its content, so browsers can keep it for a long time.
const urls = import.meta.glob("../../../assets/scene/**/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

// Image pixels per scene unit.
export const PX_PER_UNIT = sizes.pxPerUnit;

// name: the folder and the file in assets/scene/, such as "backdrops/oslo/day-1".
export function getPictureUrl(name) {
  return urls[`../../../assets/scene/${name}.webp`];
}

// A part that is hidden, but not fully: the browser skips a part with opacity 0 when it paints,
// so it would decode its image only when it shows, and that frame would be slow.
export const HIDDEN = 0.004;

// Which pictures may load now (usePictureOrder.js): the ones that are "shown", also the hidden ones that can
// show "before a hit", or "all".
export const PicturesToLoad = createContext("all");

// The painted views of every tram, from the side to turned toward the viewer.
export const TRAM_VIEW_NAMES = ["view-0", "view-15", "view-30", "view-45"];

// The player and the lever, from the arms down to the lever pulled over.
export const PLAYER_FRAMES = [
  "player/rest",
  "player/reach-1",
  "player/reach-2",
  "player/pull-1",
  "player/pull-2",
  "player/pull-3",
  "player/pull-4",
];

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

// Loads a picture, so it shows at once when the scene uses it. Returns false when that fails.
function loadPicture(url) {
  const picture = new Image();
  picture.src = url;
  return picture.decode().then(
    () => true,
    () => false,
  );
}

// Loads the view of a tram that shows while it waits. Returns false when that fails.
export function loadTram(tram) {
  return loadPicture(getSprite(`tram/${tram}/${TRAM_VIEW_NAMES[0]}`).href);
}

// Loads what lies behind a tram, in the current mode: the land and its border. tile: from 0. tramBefore:
// the tram of the tile before, or null. When it is of another city, its water may need a quay end at the join
// (getJoinWater), and its border a pillar (hasBorderPillar). Returns false when that fails.
export async function loadBackdrop(tram, tile, tramBefore = null) {
  const { theme } = document.documentElement.dataset;
  const backdrop = getBackdrop(tram);
  const pictures = [getTilePicture(backdrop, tile, theme), getBorderPicture(backdrop, theme)];
  const mode = theme === "dark" ? "night" : "day";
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

// Waits until every sprite that the scene on the page asks for now has loaded. One that fails or does
// not answer in time counts too: the game goes on without it.
export function waitForSprites() {
  const images = [...document.querySelectorAll(".scene-stage image[href]")];
  const hrefs = new Set(images.map((image) => image.href.baseVal));
  return waitForPictures([...hrefs].map(loadPicture));
}

// How far two points of an edge are from each other, up and down.
export const EDGE_STEP = sizes.edgeBand / PX_PER_UNIT;

// The painted outline of one side of a sprite, as points from the top left corner of its image: the
// front of a view of the tram, or the side of a doll or a thing where the tram comes from.
export function getEdge(name) {
  return sizes.sprites[name].edge.flatMap((x, band) =>
    x === null ? [] : [{ x: x / PX_PER_UNIT, y: (band + 0.5) * EDGE_STEP }],
  );
}

export function hasSprite(name) {
  return name in sizes.sprites;
}

// The folder with the pictures of a doll. A person on a track is tied up. The player at the lever and the
// passengers in the tram are not.
export function getDollFolder(name, isTied) {
  return `dolls/${isTied ? "tied" : "untied"}/${name}`;
}

// name: the folder and the file, such as "dolls/tied/robber/calm". Some images have more measures:
// - railsY: for the track parts, how far below the image's top edge the rails' middle line is.
// - middleX: for a thing on a track, where its middle is in the image.
// - middleX, middleY: for a dead doll, where the middle of its body is in the image.
// - baseY: for a strip of grass blades, how far below the image's top edge its base line is.
// - footX, footY, bodyLeft, bodyRight: for a plant, where it stands in the image, and its sides without its shadow.
export function getSprite(name) {
  const { width, height, railsY, middleX, middleY, baseY } = sizes.sprites[name];
  const { footX, footY, bodyLeft, bodyRight } = sizes.sprites[name];
  return {
    href: getPictureUrl(name),
    width: width / PX_PER_UNIT,
    height: height / PX_PER_UNIT,
    railsY: railsY / PX_PER_UNIT,
    middleX: middleX / PX_PER_UNIT,
    middleY: middleY / PX_PER_UNIT,
    baseY: baseY / PX_PER_UNIT,
    footX: footX / PX_PER_UNIT,
    footY: footY / PX_PER_UNIT,
    bodyLeft: bodyLeft / PX_PER_UNIT,
    bodyRight: bodyRight / PX_PER_UNIT,
  };
}
