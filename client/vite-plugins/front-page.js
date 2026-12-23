// After the build, writes front-page.html next to index.html: the same page, with the front page drawn in
// it already, and with the styles and theme.js inside. So a browser shows it after one answer of the
// server, before the app is there, and then the app takes it over (main.jsx). The server sends it for
// "/" (server/src/clientFiles.js).
import fs from "node:fs/promises";
import path from "node:path";
import { createServer } from "vite";

const EMPTY_ROOT = '<div id="root"></div>';
const THEME_SCRIPT = '<script src="/theme.js"></script>';
const STYLES_LINK = /<link rel="stylesheet"[^>]* href="\/(assets\/[^"]+)">/;
// early.js and the addresses that it reads are only for the Play page.
const PLAY_PAGE_PARTS = /<link rel="backdrop"[^>]*>|<script src="\/early\.js"><\/script>/g;

// Loads the components through Vite, because Node cannot read JSX and picture imports.
async function drawFrontPage(clientFolder) {
  // timing.js asks for this setting when it loads.
  globalThis.window = { matchMedia: () => ({ matches: false }) };
  const vite = await createServer({
    root: clientFolder,
    appType: "custom",
    logLevel: "error",
    server: { middlewareMode: true, ws: false },
  });
  try {
    const page = await vite.ssrLoadModule("/src/drawFrontPage.jsx");
    return page.drawFrontPage();
  } finally {
    await vite.close();
    delete globalThis.window;
  }
}

// part: a text or a pattern that must be in the page.
function replacePart(page, part, newText) {
  const newPage = page.replace(part, () => newText);
  if (newPage === page) {
    throw new Error(`index.html has no ${part} for the front page.`);
  }
  return newPage;
}

export default function frontPage() {
  let config;
  return {
    name: "front-page",
    apply: "build",
    configResolved(resolvedConfig) {
      config = resolvedConfig;
    },
    async closeBundle() {
      const buildFolder = path.resolve(config.root, config.build.outDir);
      const readBuilt = (file) => fs.readFile(path.join(buildFolder, file), "utf8");
      let page = await readBuilt("index.html");
      const stylesFile = page.match(STYLES_LINK)[1];
      const html = await drawFrontPage(config.root);
      page = replacePart(page, EMPTY_ROOT, `<div id="root">${html}</div>`);
      page = replacePart(page, THEME_SCRIPT, `<script>${await readBuilt("theme.js")}</script>`);
      page = replacePart(page, STYLES_LINK, `<style>${await readBuilt(stylesFile)}</style>`);
      page = replacePart(page, PLAY_PAGE_PARTS, "");
      await fs.writeFile(path.join(buildFolder, "front-page.html"), page);
    },
  };
}
