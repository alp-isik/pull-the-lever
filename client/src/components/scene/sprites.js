// The painted images of the scene (made by scripts/cut-sprites.js), with their size in scene units.
import { preload } from "react-dom";
import sizes from "../../assets/scene/sizes.json";

// Vite gives each file a URL with a hash of its content, so browsers can keep it for a long time.
const urls = import.meta.glob("../../assets/scene/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

// Starts to load the images every dilemma needs while the Play page waits for its data: the
// waiting tram, the tracks, the player at the lever, and the levers on the answer cards. The
// panorama tile depends on the dilemma, so it loads with the scene.
export function preloadScene() {
  const names = [
    "tram-0",
    "track",
    "turnout",
    "player-1",
    "player-2",
    "player-3",
    "player-4",
    "lever-leave",
    "lever-pull",
  ];
  for (const name of names) {
    preload(getSprite(name).href, { as: "image" });
  }
}

// Some images have more measures:
// - railsY: for the track parts, how far below the image's top edge the rails' middle line is.
// - reach: for a worried doll, how far its left hand or side is from its middle line.
// - middleX, middleY: for a dead doll, where the middle of its body is in the image.
export function getSprite(name) {
  const { width, height, railsY, reach, middleX, middleY } = sizes.sprites[name];
  return {
    href: urls[`../../assets/scene/${name}.webp`],
    width: width / sizes.pxPerUnit,
    height: height / sizes.pxPerUnit,
    railsY: railsY / sizes.pxPerUnit,
    reach: reach / sizes.pxPerUnit,
    middleX: middleX / sizes.pxPerUnit,
    middleY: middleY / sizes.pxPerUnit,
  };
}
