// The painted images of the scene (made by scripts/cut-sprites.js), with their size in scene units.
import { preload } from "react-dom";
import sizes from "../../assets/scene/sizes.json";

// Vite gives each file a URL with a hash of its content, so browsers can keep it for a long time.
const urls = import.meta.glob("../../assets/scene/**/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

// Image pixels per scene unit.
export const PX_PER_UNIT = sizes.pxPerUnit;

// A part that is hidden, but not fully: the browser skips a part with opacity 0 when it paints,
// so it would decode its image only when it shows, and that frame would be slow.
export const HIDDEN = 0.004;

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

// Starts to load the images every dilemma needs while the Play page waits for its data: the
// waiting tram, the tracks, the player at the lever, and the levers on the answer cards. The
// panorama tile depends on the dilemma, so it loads with the scene.
export function preloadScene() {
  const names = [
    "tram/view-0",
    "tracks/straight",
    "tracks/turnout",
    ...PLAYER_FRAMES,
    "lever/leave",
    "lever/pull",
  ];
  for (const name of names) {
    preload(getSprite(name).href, { as: "image" });
  }
}

export function hasSprite(name) {
  return name in sizes.sprites;
}

// name: the folder and the file, such as "dolls/robber/calm". Some images have more measures:
// - railsY: for the track parts, how far below the image's top edge the rails' middle line is.
// - middleX: for a thing on a track, where its middle is in the image.
// - middleX, middleY: for a dead doll, where the middle of its body is in the image.
// - reach: how far the left edge of a thing, or the left hand or side of a worried doll, is from its
//   middle.
export function getSprite(name) {
  const { width, height, railsY, reach, middleX, middleY } = sizes.sprites[name];
  return {
    href: urls[`../../assets/scene/${name}.webp`],
    width: width / PX_PER_UNIT,
    height: height / PX_PER_UNIT,
    railsY: railsY / PX_PER_UNIT,
    reach: reach / PX_PER_UNIT,
    middleX: middleX / PX_PER_UNIT,
    middleY: middleY / PX_PER_UNIT,
  };
}
