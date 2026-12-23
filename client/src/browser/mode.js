// The two modes, as the pictures name them: "day" or "night". The page has one, from <html data-theme="...">, which is
// "light" or "dark". Its pictures have their own, from <html data-pictures="...">: after a flip of the theme switch they
// follow when those of the new mode are there (missingPictures.js). public/theme.js sets both at the start.
import { useSyncExternalStore } from "react";

export function getPageMode() {
  if (document.documentElement.dataset.theme === "dark") {
    return "night";
  }
  return "day";
}

// The mode of the pictures.
export function getMode() {
  return document.documentElement.dataset.pictures;
}

export function turnMode(mode) {
  document.documentElement.dataset.pictures = mode;
}

function subscribe(onChange) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-pictures"] });
  return () => observer.disconnect();
}

// For a picture in an SVG that has its own night version: CSS cannot change the address of an SVG image, so the
// part reads the mode here, and draws again when it changes. A CSS background needs no hook: scene.css picks
// its picture.
export function useMode() {
  return useSyncExternalStore(subscribe, getMode);
}
