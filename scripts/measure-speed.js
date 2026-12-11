// Measures the speed of the Play page on a phone screen with a 4x slower processor: the load,
// then the frames of 3 votes (the switch, the drive, the hit and the results).
// Run `npm run build` first. The script starts its own server on a seeded database in the temp
// folder, so the votes do not land in the dev database.
// Run: npm run speed
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 4180;
const BASE_URL = `http://localhost:${PORT}`;
const CPU_SLOWDOWN = 4;
const VOTES = 3;
// The time a vote has for the switch, the drive, the hit and the results.
const VOTE_MS = 6000;

// Records the time between frames, and the frames over 50 ms (the Long Animation Frames API),
// until stopRecording() is called in the page. Runs in the page.
function startRecording() {
  const startTime = performance.now();
  window.speedCheck = { frameTimes: [], longFrames: [], isRecording: true };
  let lastTime = startTime;
  function onFrame(now) {
    window.speedCheck.frameTimes.push(now - lastTime);
    lastTime = now;
    if (window.speedCheck.isRecording) {
      requestAnimationFrame(onFrame);
    }
  }
  requestAnimationFrame(onFrame);
  window.speedCheck.observer = new PerformanceObserver((list) => {
    for (const frame of list.getEntries()) {
      // The browser can report a frame from before the recording, such as one of the page load.
      if (frame.startTime < startTime) {
        continue;
      }
      const scriptMs = frame.scripts.reduce((sum, script) => sum + script.duration, 0);
      window.speedCheck.longFrames.push({
        ms: Math.round(frame.duration),
        scriptMs: Math.round(scriptMs),
      });
    }
  });
  window.speedCheck.observer.observe({ type: "long-animation-frame" });
}

// The observer stops too, so the next recording does not get its frames. Runs in the page.
function stopRecording() {
  const { frameTimes, longFrames, observer } = window.speedCheck;
  window.speedCheck.isRecording = false;
  observer.disconnect();
  return { frameTimes, longFrames };
}

async function measureVote(page, card) {
  await page.evaluate(startRecording);
  // Frames from before the click count too: the first one after the start is not a whole frame.
  await page.waitForTimeout(300);
  await card.click();
  await page.waitForTimeout(VOTE_MS);
  const recorded = await page.evaluate(stopRecording);
  const frameTimes = recorded.frameTimes.slice(1);
  return {
    slowestFrameMs: Math.round(Math.max(0, ...frameTimes)),
    framesOver17ms: frameTimes.filter((time) => time > 17).length,
    longFrames: recorded.longFrames,
  };
}

// The times of a cold load of the Play page, with no files in the cache.
async function measureLoad(page) {
  await page.goto(BASE_URL + "/play");
  await page.locator("main button").first().waitFor();
  return page.evaluate(() => {
    const paint = performance.getEntriesByName("first-contentful-paint")[0];
    const files = performance.getEntriesByType("resource");
    const kilobytes = (pattern) =>
      Math.round(
        files
          .filter((file) => pattern.test(file.name))
          .reduce((sum, file) => sum + file.transferSize, 0) / 1024,
      );
    return {
      firstPaintMs: Math.round(paint?.startTime ?? 0),
      scriptKb: kilobytes(/\.js/),
      cssKb: kilobytes(/\.css/),
      fontKb: kilobytes(/\.woff2/),
    };
  });
}

// A server on its own seeded database. Resolves when it listens.
function startServer(databaseFile) {
  const env = { ...process.env, PORT: String(PORT), DATABASE_FILE: databaseFile };
  const seed = spawnSync(process.execPath, ["--env-file-if-exists=.env", "server/src/db/seed.js"], {
    env,
    encoding: "utf8",
  });
  if (seed.status !== 0) {
    throw new Error(`The seed failed:\n${seed.stderr}`);
  }
  const server = spawn(process.execPath, ["--env-file-if-exists=.env", "server/src/server.js"], {
    env,
  });
  let errors = "";
  server.stderr.on("data", (data) => {
    errors += data;
  });
  return new Promise((resolve, reject) => {
    server.stdout.on("data", (data) => {
      if (data.toString().includes("Server runs on")) {
        resolve(server);
      }
    });
    server.on("exit", (code) => reject(new Error(`The server stopped (code ${code}):\n${errors}`)));
  });
}

async function main() {
  if (!existsSync("client/dist/index.html")) {
    console.error("Run npm run build first.");
    process.exit(1);
  }
  const tempFolder = mkdtempSync(path.join(tmpdir(), "pull-the-lever-speed-"));
  const server = await startServer(path.join(tempFolder, "speed.db"));
  const browser = await chromium.launch({ channel: "chrome" });

  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const devTools = await context.newCDPSession(page);
    await devTools.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
    await devTools.send("Network.enable");
    await devTools.send("Network.setCacheDisabled", { cacheDisabled: true });
    console.log(
      `Load, ${CPU_SLOWDOWN}x slower processor:`,
      JSON.stringify(await measureLoad(page)),
    );
    await devTools.send("Network.setCacheDisabled", { cacheDisabled: false });

    const nextButton = page.getByRole("button", { name: /Next dilemma|See your results/ });
    const answerCard = page
      .locator("main button:not([disabled])")
      .filter({ hasNotText: /Next dilemma|See your results/ })
      .first();
    for (let vote = 1; vote <= VOTES; vote++) {
      await answerCard.waitFor();
      console.log(`Vote ${vote}:`, JSON.stringify(await measureVote(page, answerCard)));
      await nextButton.click();
    }
  } finally {
    await browser.close();
    // Windows keeps the database file locked until the server has stopped.
    const stopped = new Promise((resolve) => server.once("exit", resolve));
    server.kill();
    await stopped;
    rmSync(tempFolder, { recursive: true, force: true });
  }
}

main();
