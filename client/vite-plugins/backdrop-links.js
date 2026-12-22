// Puts the addresses of the first backdrop tile of every tram and of its border in index.html, by day and
// by night, in front of early.js. Only that script reads them: the build gives the pictures other names,
// and puts those in.
import {
  getBackdrop,
  getBorderPicture,
  getTilePicture,
} from "../src/components/scene/land/backdrops.js";
import { TRAMS } from "../src/components/scene/tram/trams.js";

const EARLY_SCRIPT = '<script src="/early.js"></script>';

function getLinks(tram, theme) {
  const backdrop = getBackdrop(tram);
  return [getTilePicture(backdrop, 0, theme), getBorderPicture(backdrop, theme)].map(
    (picture) =>
      `<link rel="backdrop" data-tram="${tram}" data-theme="${theme}" href="/src/assets/scene/${picture}.webp" />`,
  );
}

export default function backdropLinks() {
  return {
    name: "backdrop-links",
    transformIndexHtml: {
      // Before Vite looks for the files that the page uses.
      order: "pre",
      handler(page) {
        const links = TRAMS.flatMap((tram) => [
          ...getLinks(tram, "light"),
          ...getLinks(tram, "dark"),
        ]);
        return page.replace(EARLY_SCRIPT, [...links, EARLY_SCRIPT].join("\n    "));
      },
    },
  };
}
