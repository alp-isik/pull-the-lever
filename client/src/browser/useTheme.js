// The mode of the page, "light" or "dark", from <html data-theme="..."> (public/theme.js and
// ThemeToggle.jsx set it). For a picture in an SVG that has its own night version: CSS cannot change the
// address of an SVG image, so the part reads the mode here, and draws again when it changes. A CSS
// background needs no hook: scene.css picks its picture.
import { useSyncExternalStore } from "react";

function subscribe(onChange) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function getTheme() {
  if (document.documentElement.dataset.theme === "dark") {
    return "dark";
  }
  return "light";
}

export default function useTheme() {
  return useSyncExternalStore(subscribe, getTheme);
}
