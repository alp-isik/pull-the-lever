// The grass of the scene: the one of now, and three new ones to choose from with ?grass=a, b or c in the
// address. Each has its own pictures in assets/scene/ground/<option>/ and assets/scene/grass-blades/<option>/.
// blades: the piece of painted grass that repeats, its size in scene units. light: the soft light and shade
// over it, its size too. It is wider than any window, so nobody sees it repeat. The blades of "c" have most of
// their light and shade in them already. Every width goes a whole number of times into 3 tiles, so the
// panorama loops.
import { STAGE, STEP, TILE_WIDTH } from "./geometry.js";
import { getPictureUrl } from "./sprites.js";

const GRASS_OPTIONS = {
  a: { blades: [1086, 340], light: [STAGE.width, 5 * STEP] },
  b: { blades: [1086, 340], light: [STAGE.width, 5 * STEP] },
  c: { blades: [TILE_WIDTH, 4 * STEP], light: [STAGE.width, 5 * STEP] },
};

// The build draws the front page without an address.
function readOption() {
  const option = new URLSearchParams(globalThis.window?.location?.search).get("grass");
  return Object.hasOwn(GRASS_OPTIONS, option) ? option : null;
}

// "a", "b", "c", or null for the grass of now.
export const grassOption = readOption();

// The folder of the grass blades of this option (sprites.js: getSprite).
export const GRASS_BLADES_FOLDER = grassOption ? `grass-blades/${grassOption}` : "grass-blades";

// How far the soft shade on the grass next to the gravel reaches above and below a track part, in units. It
// lies under the tracks, so the gravel lies in the grass and not on it.
export const SHADE_ROOM = 48;

function toUrl(name) {
  return `url("${getPictureUrl(name)}")`;
}

// The pictures of the ground and where they lie, as CSS variables (scene.css: .scene-ground[style]).
// tile: the panorama tile of this dilemma, from 0. steps: how many steps down the tracks have gone. With both,
// the grass stays in its place when the stage moves on to the next tile.
export function getGroundStyle(tile, steps) {
  if (!grassOption) {
    return undefined;
  }
  const { blades, light } = GRASS_OPTIONS[grassOption];
  const folder = `ground/${grassOption}`;
  return {
    "--day": toUrl(`${folder}/day`),
    "--night": toUrl(`${folder}/night`),
    "--light": toUrl(`${folder}/light`),
    "--blades-width": blades[0],
    "--blades-height": blades[1],
    "--light-width": light[0],
    "--light-height": light[1],
    "--ground-x": -(tile * TILE_WIDTH + STAGE.left),
    "--ground-y": -steps * STEP,
  };
}
