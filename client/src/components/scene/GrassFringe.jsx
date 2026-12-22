// Grass blades in front of the bottom edge of a thing that stands or lies on the grass, so the grass hides
// a little of it, like real grass hides feet. scripts/art/grass-blades.js paints them from the felt grass
// of the ground, so they look like the same grass, with a night picture like the ground's. A strip stands
// with its base line on (0, 0).
import useTheme from "../../browser/useTheme.js";
import { GRASS_BLADES_FOLDER } from "./grassOptions.js";
import { Picture } from "./Sprite.jsx";
import { getSprite } from "./sprites.js";

// The painted strips: a few of each size, so two things side by side do not look copied.
const STRIP_SIZES = ["medium", "large"];
const STRIPS_OF_A_SIZE = 3;

// The folder of the strip whose width is nearest to width, so it stretches the least. variant: any whole
// number, for which strip of that size.
function getStripFolder(width, variant) {
  const getStretch = (size) =>
    Math.abs(Math.log(getSprite(`${GRASS_BLADES_FOLDER}/${size}-1/day`).width / width));
  const size = STRIP_SIZES.reduce((best, next) =>
    getStretch(next) < getStretch(best) ? next : best,
  );
  return `${GRASS_BLADES_FOLDER}/${size}-${(variant % STRIPS_OF_A_SIZE) + 1}`;
}

// width: how wide the blades stand, in units. variant: see getStripFolder. rest: more for the Picture,
// such as isHidden. The night picture is already dark, so it gets no moonlight (scene.css).
export default function GrassFringe({ width, variant = 0, className = "", ...rest }) {
  const mode = useTheme() === "dark" ? "night" : "day";
  const folder = getStripFolder(width, variant);
  const { height, baseY } = getSprite(`${folder}/day`);
  return (
    <Picture
      name={`${folder}/${mode}`}
      className={`${className} scene-grass`}
      x={-width / 2}
      y={-baseY}
      width={width}
      height={height}
      preserveAspectRatio="none"
      {...rest}
    />
  );
}
