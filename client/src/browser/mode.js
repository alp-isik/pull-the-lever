// The mode of the page, as the pictures name it: "day" or "night". It comes from <html data-theme="...">, which
// is "light" or "dark" (public/theme.js and ThemeToggle.jsx set it).
import { useSyncExternalStore } from "react";

export function getMode() {
  if (document.documentElement.dataset.theme === "dark") {
    return "night";
  }
  return "day";
}

function subscribe(onChange) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

// For a picture in an SVG that has its own night version: CSS cannot change the address of an SVG image, so the
// part reads the mode here, and draws again when it changes. A CSS background needs no hook: scene.css picks
// its picture.
export function useMode() {
  return useSyncExternalStore(subscribe, getMode);
}
