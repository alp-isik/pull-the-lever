// Lengths and pictures for the parts that CSS draws: the land and the sky (scene.css, sky.css).
import { getPictureUrl } from "./sprites.js";

// A length in scene units.
export function toUnits(units) {
  return `calc(${units} * var(--unit))`;
}

// name: see getPictureUrl.
export function toCssUrl(name) {
  return `url("${getPictureUrl(name)}")`;
}
