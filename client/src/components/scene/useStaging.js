// Which staging of the scene this screen has (stagings.js): the one of a phone, upright or on its side, or the wide
// one. The same media as in scene.css.
import { useSyncExternalStore } from "react";
import { STAGINGS } from "./stagings.js";

const PHONE_MEDIA = "(width < 40rem), (height <= 30rem)";

// Made once, at the first question: the timing functions ask many times in each render.
let phoneScreen = null;
function getPhoneScreen() {
  phoneScreen ??= window.matchMedia(PHONE_MEDIA);
  return phoneScreen;
}

export function getStaging() {
  return getPhoneScreen().matches ? STAGINGS.phone : STAGINGS.wide;
}

function watchScreen(onChange) {
  getPhoneScreen().addEventListener("change", onChange);
  return () => getPhoneScreen().removeEventListener("change", onChange);
}

// The component draws again when the screen changes, for example when the player turns the phone.
export default function useStaging() {
  return useSyncExternalStore(watchScreen, getStaging);
}
