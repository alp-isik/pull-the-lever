// Takes every picture of the README from the built game: an animation of one vote and three stills.
// The game runs on a free port, with the starter dilemmas and demo votes in a fresh database in
// memory, so the pictures never depend on the dev database. It needs Google Chrome and ffmpeg.
// Run: npm run readme:pictures (it builds the game first)
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { pickFakeVoteCounts } from "../server/src/db/fake-vote-counts.js";
import voteTargets from "../server/src/db/fake-vote-targets.json" with { type: "json" };
import starterDilemmas from "../server/src/db/dilemmas.json" with { type: "json" };

// The server reads its settings at import time.
process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
const { default: app } = await import("../server/src/app.js");
const { sequelize, Vote } = await import("../server/src/models/index.js");
const { createDilemma } = await import("../server/src/services/dilemmas.js");
const { voteLimit } = await import("../server/src/middleware/rateLimits.js");

const PICTURES_FOLDER = path.resolve(import.meta.dirname, "..", "docs", "screenshots");
// On a higher page the scene shows less to the sides, and its edge cuts the tram or the player.
const STILL_SIZE = { width: 1280, height: 760 };
// The README shows it 800px wide, so it stays sharp on a sharp screen.
const ANIMATION_SIZE = { width: 960, height: 800 };
const FRAMES_PER_SECOND = 30;
const FRAME_MS = 1000 / FRAMES_PER_SECOND;

// Nobody dies in these two after a pull: the tram hits a thing. The README shows no blood.
const ANIMATION_DILEMMA = "stranger-or-car";
const STILL_DILEMMA = "stranger-or-money";

// The player of the end screen leaves the lever in these dilemmas and pulls it in all the others.
// The verdict is then "Does what mom says".
const LEFT_DILEMMAS = [
  "old-lady-or-baby",
  "three-or-three",
  "family-or-strangers",
  "strangers-or-dog",
  "strangers-or-mom",
  "you-on-the-track",
];

// Every picture shows the same tram (trams.js).
const TRAM = "istanbul";

// In place of Math.random, so each run gives the same votes. It puts every share about 1 point above
// its target.
const fixedRandom = () => 0.6;

// The options come top track first: "Leave it", then "Pull it".
function makeDemoVotes(dilemma, index) {
  const { pullTheLeverPercent } = voteTargets.find((target) => target.key === dilemma.key);
  const counts = pickFakeVoteCounts(
    pullTheLeverPercent,
    index,
    starterDilemmas.length,
    fixedRandom,
  );
  return [counts.doNothing, counts.pullTheLever].flatMap((count, position) =>
    Array.from({ length: count }, (_, voter) => ({
      playerId: `demo-player-${position}-${voter}`,
      dilemmaId: dilemma.id,
      optionId: dilemma.Options[position].id,
    })),
  );
}

async function fillDatabase() {
  await sequelize.sync();
  for (const [index, starter] of starterDilemmas.entries()) {
    const { text, doNothing, pullTheLever, key, credit } = starter;
    const dilemma = await createDilemma(text, doNothing, pullTheLever, { key, credit });
    await Vote.bulkCreate(makeDemoVotes(dilemma, index));
  }
}

function runFfmpeg(args) {
  const result = spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { encoding: "utf8" });
  if (result.error?.code === "ENOENT") {
    throw new Error("ffmpeg is missing. Install it (https://ffmpeg.org), then run this again.");
  }
  if (result.status !== 0) {
    throw new Error(`ffmpeg failed:\n${result.stderr}`);
  }
}

// A new player on a page of this size, in the day ("light") or the night ("dark") look.
async function openPage(browser, baseURL, viewport, colorScheme) {
  const origins = [{ origin: baseURL, localStorage: [{ name: "tram", value: TRAM }] }];
  const storageState = { cookies: [], origins };
  const context = await browser.newContext({ baseURL, viewport, colorScheme, storageState });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  return page;
}

// Votes without the page: on every dilemma before stopKey, or on all of them without a stopKey.
async function answerDilemmas(page, stopKey = null) {
  // All votes of this script come from one address, so they would reach the limit.
  await voteLimit.resetKey("127.0.0.1");
  const response = await page.request.get("/api/dilemmas");
  for (const { id, key, options } of await response.json()) {
    if (key === stopKey) {
      return;
    }
    const position = LEFT_DILEMMAS.includes(key) ? 0 : 1;
    const data = { optionId: options[position].id };
    const vote = await page.request.post(`/api/dilemmas/${id}/votes`, { data });
    if (!vote.ok()) {
      throw new Error(`The vote on "${key}" failed with status ${vote.status()}.`);
    }
  }
  if (stopKey !== null) {
    throw new Error(`There is no starter dilemma "${stopKey}". Pick another one in this script.`);
  }
}

// Opens a page and waits for its text, the font and the pictures.
async function openPath(page, pagePath, text) {
  await page.goto(pagePath);
  await page.getByText(text).first().waitFor();
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

// Waits until nothing on the page moves, then takes the picture.
async function takeStill(page, name, tempFolder) {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished)),
  );
  const pngFile = path.join(tempFolder, `${name}.png`);
  await page.screenshot({ path: pngFile });
  const webpFile = path.join(PICTURES_FOLDER, `${name}.webp`);
  runFfmpeg(["-i", pngFile, "-c:v", "libwebp", "-quality", "88", webpFile]);
}

async function takeStills(browser, baseURL, tempFolder) {
  const home = await openPage(browser, baseURL, STILL_SIZE, "light");
  await openPath(home, "/", "Would you pull the lever?");
  await takeStill(home, "home", tempFolder);

  const play = await openPage(browser, baseURL, STILL_SIZE, "dark");
  await answerDilemmas(play, STILL_DILEMMA);
  await openPath(play, "/play", "Pick a track.");
  await play.getByRole("button", { name: /Pull it/ }).click();
  await play.getByRole("button", { name: /Next dilemma/ }).waitFor();
  await takeStill(play, "play", tempFolder);

  const results = await openPage(browser, baseURL, STILL_SIZE, "dark");
  await answerDilemmas(results);
  await openPath(results, "/play", "End of the line");
  await takeStill(results, "results", tempFolder);
}

// Runs in the page. Puts every animation and transition at now, the time of the film in
// milliseconds. One that it sees for the first time starts at now.
function setAnimationTime(now) {
  window.animationStarts ??= new WeakMap();
  for (const animation of document.getAnimations()) {
    if (!window.animationStarts.has(animation)) {
      window.animationStarts.set(animation, now);
      animation.pause();
    }
    const time = now - window.animationStarts.get(animation);
    if (time >= animation.effect.getComputedTiming().endTime) {
      animation.finish();
    } else {
      animation.currentTime = time;
    }
  }
}

// Runs in the page. A screenshot has no mouse pointer, so the film draws its own.
function addPointer() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "film-pointer";
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.style.cssText =
    "position: fixed; top: 0; left: 0; width: 30px; height: 30px; z-index: 99; pointer-events: none";
  const arrow = document.createElementNS("http://www.w3.org/2000/svg", "path");
  arrow.setAttribute("d", "M2 1v18l4.6-4.2 3 7 3.4-1.5-3-6.8H16z");
  arrow.setAttribute("fill", "#fff");
  arrow.setAttribute("stroke", "#222");
  arrow.setAttribute("stroke-width", "1.4");
  svg.append(arrow);
  document.body.append(svg);
}

async function movePointer(page, x, y) {
  await page.mouse.move(x, y);
  await page.evaluate(
    ([left, top]) => {
      document.querySelector("#film-pointer").style.translate = `${left}px ${top}px`;
    },
    [x, y],
  );
}

// Films one vote, frame by frame. The page's clock and its animations stand still between two frames,
// so a slow screenshot never makes the film skip.
async function filmVote(page, tempFolder) {
  let frameCount = 0;

  async function filmFrame() {
    const now = frameCount * FRAME_MS;
    await page.evaluate(setAnimationTime, now);
    await page.screenshot({
      path: path.join(tempFolder, `frame-${String(frameCount).padStart(4, "0")}.png`),
    });
    await page.clock.runFor(FRAME_MS);
    frameCount += 1;
    // For what the timers started just now.
    await page.evaluate(setAnimationTime, frameCount * FRAME_MS);
  }

  async function filmSeconds(seconds, beforeFrame = async () => {}) {
    const count = Math.round(seconds * FRAMES_PER_SECOND);
    for (let frame = 1; frame <= count; frame++) {
      await beforeFrame(frame / count);
      await filmFrame();
    }
  }

  const pull = page.getByRole("button", { name: /Pull it/ });
  const box = await pull.boundingBox();
  const start = { x: ANIMATION_SIZE.width * 0.62, y: ANIMATION_SIZE.height - 40 };
  const end = { x: box.x + box.width * 0.72, y: box.y + box.height * 0.5 };
  await page.evaluate(addPointer);
  await movePointer(page, start.x, start.y);

  await filmSeconds(1.8);
  await filmSeconds(0.7, async (share) => {
    const eased = share * share * (3 - 2 * share);
    const x = start.x + (end.x - start.x) * eased;
    const y = start.y + (end.y - start.y) * eased;
    await movePointer(page, x, y);
  });
  await filmSeconds(0.4);
  await page.mouse.down();
  await filmSeconds(0.1);
  await page.mouse.up();
  // The answer of the server is in the page before the film goes on. It shows at the hit.
  await page.getByText("people agree with you").waitFor({ state: "attached" });
  await filmSeconds(6);
}

async function makeAnimation(browser, baseURL, tempFolder) {
  const page = await openPage(browser, baseURL, ANIMATION_SIZE, "light");
  await answerDilemmas(page, ANIMATION_DILEMMA);
  await page.clock.install();
  await openPath(page, "/play", "Pick a track.");
  await page.clock.pauseAt(Date.now() + 60000);
  await filmVote(page, tempFolder);
  runFfmpeg([
    ...["-framerate", String(FRAMES_PER_SECOND)],
    ...["-i", path.join(tempFolder, "frame-%04d.png")],
    ...["-c:v", "libwebp_anim", "-quality", "80", "-compression_level", "6", "-loop", "0"],
    path.join(PICTURES_FOLDER, "vote.webp"),
  ]);
}

async function main() {
  runFfmpeg(["-version"]);
  mkdirSync(PICTURES_FOLDER, { recursive: true });
  const tempFolder = mkdtempSync(path.join(tmpdir(), "pull-the-lever-pictures-"));
  let server;
  let browser;
  try {
    await fillDatabase();
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const baseURL = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ channel: "chrome" });
    await takeStills(browser, baseURL, tempFolder);
    await makeAnimation(browser, baseURL, tempFolder);
  } finally {
    await browser?.close();
    server?.close();
    await sequelize.close();
    rmSync(tempFolder, { recursive: true, force: true });
  }
  for (const name of ["vote", "home", "play", "results"]) {
    const { size } = statSync(path.join(PICTURES_FOLDER, `${name}.webp`));
    console.log(`docs/screenshots/${name}.webp: ${Math.round(size / 1024)} KB`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
