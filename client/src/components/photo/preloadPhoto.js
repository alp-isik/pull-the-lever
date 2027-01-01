// Asks for the pictures of the group photo before the end screen, so the photo is there at once.
import { getPictureMode } from "../../browser/mode.js";
import { preloadPictures } from "../scene/pictures/loading.js";
import { getHits } from "./hits.js";
import { getPhotoPictures } from "./photoPictures.js";

// dilemmas: the list with all picks of the player.
export default function preloadPhoto(dilemmas) {
  const picks = dilemmas.flatMap(({ key, options, pickedOptionId }) => {
    const option = options.find(({ id }) => id === pickedOptionId);
    return option ? [{ ...option, key, pickedPosition: option.position }] : [];
  });
  preloadPictures(getPhotoPictures(getHits(picks), getPictureMode()));
}
