// Asks for the pictures of the group photo before the end screen, so the photo is there at once.
import { preloadPictures } from "../scene/pictures/sprites.js";
import { getHits } from "./hits.js";
import { getPhotoPictures } from "./photoLayout.js";

// dilemmas: the list with all picks of the player.
export default function preloadPhoto(dilemmas) {
  const picks = dilemmas.flatMap(({ key, options, pickedOptionId }) => {
    const option = options.find(({ id }) => id === pickedOptionId);
    return option ? [{ ...option, key, pickedPosition: option.position }] : [];
  });
  const mode = document.documentElement.dataset.theme === "dark" ? "night" : "day";
  preloadPictures(getPhotoPictures(getHits(picks), mode));
}
