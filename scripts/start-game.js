// Starts the built game for the browser tests and the README pictures: the server on a free port, with
// an empty database in memory, and Chrome. They also get the parts of the server they use from here,
// because the server reads its settings at import time, so the settings must come first.
import { once } from "node:events";
import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import starterDilemmas from "../server/src/db/dilemmas.json" with { type: "json" };

export const ADMIN_PASSWORD = "test-admin-password";

// A copy of the build. Else a build that runs during a test takes files away: a picture then does not decode, or
// the page has no styles, and a check fails for no reason.
const buildFolder = path.resolve(import.meta.dirname, "..", "client", "dist");
// The build writes this file last (client/vite-plugins/front-page.js).
if (!existsSync(path.join(buildFolder, "front-page.html"))) {
  throw new Error("Run npm run build first.");
}
const servedFolder = mkdtempSync(path.join(tmpdir(), "pull-the-lever-build-"));
cpSync(buildFolder, servedFolder, { recursive: true });

process.env.CLIENT_BUILD_FOLDER = servedFolder;
process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
process.env.JWT_SECRET = "test-jwt-secret-of-32-characters";
const { default: app } = await import("../server/src/app.js");
export const { sequelize, Vote } = await import("../server/src/models/index.js");
export const { createDilemma, updateDilemma } = await import("../server/src/services/dilemmas.js");
const { apiLimit, voteLimit } = await import("../server/src/middleware/rateLimits.js");

// The names of the answer cards, by the track they stand for.
export const ANSWERS = { top: /Leave it/, bottom: /Pull it/ };
export const OTHER_SIDE = { top: "bottom", bottom: "top" };
export const FIVE_PEOPLE = { label: "5 people", people: 5 };
export const PASSENGERS = { label: "2 passengers", people: 2 };
export const YOU = { label: "You", people: 1 };

// What stands on a track, for createDilemma and updateDilemma.
export function toTrack({ label, people }) {
  return { trackLabel: label, peopleOnTrack: people };
}

// Puts all starter dilemmas in the game, and returns them in play order.
export async function addStarterDilemmas() {
  const dilemmas = [];
  for (const { text, doNothing, pullTheLever, key, credit } of starterDilemmas) {
    dilemmas.push(await createDilemma(text, doNothing, pullTheLever, { key, credit }));
  }
  return dilemmas;
}

// Waits until every picture of the scene is there that can show before a hit, also the hidden ones, so the
// dolls may react. The ones for after a hit load when the player points at an answer (usePictureOrder.js).
export async function waitForPictures(page) {
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll(".scene-stage image")];
    const afterHit = [
      '[data-face="crying"]',
      ...[".scene-dead", ".scene-blood", ".scene-thing-broken", ".scene-thing-grass"],
      ".scene-lever-green *",
      ...[".scene-note *", ".scene-dust *", ".scene-wreck *", ".scene-lever-alone *"],
    ].join(", ");
    const isAfterHit = (image) => image.matches(afterHit);
    return (
      images.length > 0 && images.every((image) => image.hasAttribute("href") || isAfterHit(image))
    );
  });
  await page.evaluate(async () => {
    const images = [...document.querySelectorAll(".scene-stage image[href]")];
    await Promise.all(images.map((image) => image.decode()));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

// All votes of a test come from one address, so many of them would reach the limit of 60 a minute, or the one of 600
// requests.
export async function resetVoteLimit() {
  await voteLimit.resetKey("127.0.0.1");
  await apiLimit.resetKey("127.0.0.1");
}

let server;
let browser;

// Returns Chrome and the address of the game.
export async function startGame(chromeArgs = []) {
  await sequelize.sync();
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  browser = await chromium.launch({ channel: "chrome", args: chromeArgs });
  return { browser, origin: `http://127.0.0.1:${server.address().port}` };
}

export async function stopGame() {
  await browser?.close();
  server?.close();
  await sequelize.close();
  rmSync(servedFolder, { recursive: true, force: true });
}
