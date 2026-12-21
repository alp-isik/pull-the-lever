// Starts the built game for the browser tests and the README pictures: the server on a free port, with
// an empty database in memory, and Chrome. They also get the parts of the server they use from here,
// because the server reads its settings at import time, so the settings must come first.
import { once } from "node:events";
import { chromium } from "playwright-core";

export const ADMIN_PASSWORD = "test-admin-password";

process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
process.env.ADMIN_PASSWORD = ADMIN_PASSWORD;
process.env.JWT_SECRET = "test-jwt-secret-of-32-characters";
const { default: app } = await import("../server/src/app.js");
export const { sequelize, Vote } = await import("../server/src/models/index.js");
export const { createDilemma, updateDilemma } = await import("../server/src/services/dilemmas.js");
export const { voteLimit } = await import("../server/src/middleware/rateLimits.js");

// The names of the answer cards, by the track they stand for.
export const ANSWERS = { top: /Leave it/, bottom: /Pull it/ };
export const OTHER_SIDE = { top: "bottom", bottom: "top" };
export const FIVE_PEOPLE = { label: "5 people", people: 5 };

// What stands on a track, for createDilemma and updateDilemma.
export function toTrack({ label, people }) {
  return { trackLabel: label, peopleOnTrack: people };
}

// Waits until every picture of the scene is there that can show before a hit, also the hidden ones, so the
// dolls may react. The ones for after a hit load when the player points at an answer (usePictureOrder.js).
export async function waitForPictures(page) {
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll(".scene-stage image")];
    const isAfterHit = (image) =>
      image.matches(
        '[data-face="crying"], .scene-dead, .scene-blood, .scene-dead-grass, .scene-thing-grass',
      );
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
}
