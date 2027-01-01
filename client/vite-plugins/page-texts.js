// At the build, writes one HTML file for each page, such as play.html: index.html with the title and the description
// of that page (shared/pageTexts.js). The server sends it for the address of the page (server/src/clientFiles.js).
import { getFullTitle, pageTexts } from "../../shared/pageTexts.js";
import { replacePart } from "./replacePart.js";

const TITLE = /<title>[^<]*<\/title>/;
const DESCRIPTION = /<meta name="description"[^>]*>/;

function putTexts(page, { title, description }) {
  const newPage = replacePart(page, TITLE, `<title>${getFullTitle(title)}</title>`);
  return replacePart(newPage, DESCRIPTION, `<meta name="description" content="${description}" />`);
}

export default function pageTextsPlugin() {
  return {
    name: "page-texts",
    apply: "build",
    // After Vite itself, which puts index.html in the bundle.
    enforce: "post",
    generateBundle(options, bundle) {
      const page = bundle["index.html"].source;
      for (const [name, texts] of Object.entries(pageTexts)) {
        this.emitFile({ type: "asset", fileName: `${name}.html`, source: putTexts(page, texts) });
      }
    },
  };
}
