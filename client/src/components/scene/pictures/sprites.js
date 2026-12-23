// The painted images of the scene (made by scripts/art/cut-sprites.js), with their size in scene units. loading.js loads
// them.
import { createContext } from "react";
import sizes from "../../../assets/scene/sizes.json";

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

const files = new Map(Object.entries(urls).map(([file, url]) => [url, file]));

// The picture of the same thing in another mode, "day" or "night", or undefined when it is the same picture in both.
// address: the whole address of a picture.
export function getTwinUrl(address, mode) {
  const file = files.get(new URL(address).pathname);
  const twin = file?.replace(/\b(day|night)\b/, mode);
  return twin === file ? undefined : urls[twin];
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
