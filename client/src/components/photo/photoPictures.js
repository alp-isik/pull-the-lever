// Which pictures the group photo of the end screen shows: everybody and everything after the hit, and the land behind
// them. The page (GroupPhoto.jsx) and the picture to share (photoFile.js) use the same ones.
import { getBackdrop, getTilePicture } from "../scene/land/backdrops.js";
import { getDollFolder, getSprite } from "../scene/pictures/sprites.js";

// The land behind the photo is the one of its tram.
const LAND_TRAM = "countryside";
const LAND_TILE = 0;

export const TRAM = "tram/countryside/view-0";
export const PLAYER = "player/rest";
export const LEVER_ALONE = "player/lever-pulled";
export const THINGS = { car: "things/car-wreck", bag: "things/bag-burst" };

export function getStandingPicture({ name, isTied }) {
  return `${getDollFolder(name, isTied)}/standing`;
}

// The pictures without ropes are painted a little bigger. In the photo everybody is as tall as with them.
export function getDollScale({ name, isTied }) {
  if (isTied) {
    return 1;
  }
  const [tied, untied] = [true, false].map((isTied) =>
    getSprite(getStandingPicture({ name, isTied })),
  );
  return tied.height / untied.height;
}

// The picture of somebody or something after the hit. hit: from getHits.
export function getHitPicture(hit) {
  return THINGS[hit.name] ?? getStandingPicture(hit);
}

// Every picture that the photo needs, on the page and as a file. mode: "day" or "night".
export function getPhotoPictures(hits, mode) {
  const names = hits.map(getHitPicture);
  const hasYou = hits.some(({ name }) => name === "you");
  return [
    ...Object.values(getLandPictures(mode)),
    TRAM,
    hasYou ? LEVER_ALONE : PLAYER,
    ...new Set(names),
  ];
}

// The pictures of the parts that placeLand (photoLayout.js) places. mode: "day" or "night".
// light, waves and blades: the grass, from the top one down.
export function getLandPictures(mode) {
  return {
    light: "ground/light",
    waves: `ground/waves/${mode}`,
    blades: `ground/blades/${mode}`,
    land: getTilePicture(getBackdrop(LAND_TRAM), LAND_TILE, mode),
    skyLight: mode === "night" ? "sky/moon" : "sky/sun",
    trackShade: "ground/shade/straight",
    track: "tracks/straight",
    trackGrass: `grass-blades/tracks/straight/${mode}`,
  };
}
