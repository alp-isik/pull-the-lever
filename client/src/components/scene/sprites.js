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
// waiting tram, the player at the lever, and the levers on the answer cards. The panorama tile
// depends on the dilemma, so it loads with the scene.
export function preloadScene() {
  const names = [
    "tram-0",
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

export function getSprite(name) {
  const { width, height } = sizes.sprites[name];
  return {
    href: urls[`../../assets/scene/${name}.webp`],
    width: width / sizes.pxPerUnit,
    height: height / sizes.pxPerUnit,
  };
}
