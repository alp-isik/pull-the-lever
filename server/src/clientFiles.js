// Serves the built React app: its files, and a page for each address. In development, Vite does this.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { pagePaths } from "../../shared/pagePaths.js";
import config from "./config.js";

// A page route such as /play has no file extension. A file such as /assets/app.js has one.
function isPageRoute(req) {
  if (path.extname(req.path) === "") {
    return true;
  }
  return false;
}

// no-cache: the browser asks each time if the page changed, so a new build shows at once.
function sendPage(res, status, fileName) {
  res.status(status).sendFile(path.join(config.clientBuildFolder, fileName), {
    headers: { "Cache-Control": "no-cache" },
  });
}

// For the Content Security Policy. The front page has theme.js inside
// (client/vite-plugins/front-page.js). The policy blocks a script inside a page, unless it names the hash
// of exactly this script.
export function getAllowedScripts() {
  const themeScript = path.join(config.clientBuildFolder, "theme.js");
  if (!fs.existsSync(themeScript)) {
    return ["'self'"];
  }
  // A browser reads the line ends of Windows in a page as plain ones, and then makes the hash.
  const script = fs.readFileSync(themeScript, "utf8").replaceAll("\r\n", "\n");
  const hash = crypto.createHash("sha256").update(script).digest("base64");
  return ["'self'", `'sha256-${hash}'`];
}

// Call it after the routes of the API: it answers every other address.
export function serveClientFiles(app) {
  if (!fs.existsSync(config.clientBuildFolder)) {
    return;
  }

  // Vite puts a hash of each file's content in its name in assets/. A changed file gets a new
  // name, so the browser can keep a file for a year and never ask again.
  app.use(
    "/assets",
    express.static(path.join(config.clientBuildFolder, "assets"), {
      maxAge: "1y",
      immutable: true,
    }),
  );
  app.use(express.static(config.clientBuildFolder, { index: false }));

  // React shows the page. Express also matches a page with a trailing slash, as React Router does.
  // The front page has its texts in the HTML already (client/vite-plugins/front-page.js), and each other page its
  // title and description (client/vite-plugins/page-texts.js).
  for (const [name, address] of Object.entries(pagePaths)) {
    const fileName = name === "home" ? "front-page.html" : `${name}.html`;
    app.get(address, (req, res) => {
      sendPage(res, 200, fileName);
    });
  }
  // Any other page does not exist: React shows its not-found page, with status 404.
  // A missing file gets a plain 404, not the page.
  app.get("/{*path}", (req, res, next) => {
    if (!isPageRoute(req)) {
      return next();
    }
    sendPage(res, 404, "notFound.html");
  });
}
