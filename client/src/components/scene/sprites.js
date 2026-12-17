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
// backdrop of the current mode, the waiting tram and the lever.
export function preloadScene() {
  const backdrop = document.documentElement.dataset.theme === "dark" ? "bg-night" : "bg-day";
  for (const name of [backdrop, "tram-0", "lever-leave", "lever-pull"]) {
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
