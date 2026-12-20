// Puts the address of the first backdrop tile of every tram in index.html, by day and by night, in front
// of early.js. Only that script reads them: the build gives the pictures other names, and puts those in.
import { getBackdrop, getTilePicture } from "./src/components/scene/backdrops.js";
import { TRAMS } from "./src/components/scene/trams.js";

const EARLY_SCRIPT = '<script src="/early.js"></script>';

function getLink(tram, theme) {
  const picture = getTilePicture(getBackdrop(tram), 0, theme);
  const address = `/src/assets/scene/${picture}.webp`;
  return `<link rel="backdrop" data-tram="${tram}" data-theme="${theme}" href="${address}" />`;
}

export default function backdropLinks() {
  return {
    name: "backdrop-links",
    transformIndexHtml: {
      // Before Vite looks for the files that the page uses.
      order: "pre",
      handler(page) {
        const links = TRAMS.flatMap((tram) => [getLink(tram, "light"), getLink(tram, "dark")]);
        return page.replace(EARLY_SCRIPT, [...links, EARLY_SCRIPT].join("\n    "));
      },
    },
  };
}
