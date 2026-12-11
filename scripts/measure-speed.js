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
// The time for one frame at 60 fps. A slower frame is a dropped frame.
const FRAME_BUDGET_MS = 17;
// After the results show, the train drives on a little: measure this long more.
const AFTER_RESULTS_MS = 1500;
// The answer cards start with their side label (SIDE_LABELS in PlayPage.jsx).
const ANSWER_CARD_NAME = /^(Top|Bottom)/;
const NEXT_BUTTON_NAME = /Next dilemma|See your results/;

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

// From the click until the train has driven past the people.
async function measureVote(page, card, nextButton) {
  await page.evaluate(startRecording);
  // Some frames before the click too, so a slow click frame is not the first one.
  await page.waitForTimeout(300);
  await card.click();
  await nextButton.waitFor();
  await page.waitForTimeout(AFTER_RESULTS_MS);
  const recorded = await page.evaluate(stopRecording);
  // The first time runs from the start of the recording, not from a frame.
  const frameTimes = recorded.frameTimes.slice(1);
  return {
    slowestFrameMs: Math.round(Math.max(0, ...frameTimes)),
    droppedFrames: frameTimes.filter((time) => time > FRAME_BUDGET_MS).length,
    longFrames: recorded.longFrames,
  };
}

// The times of a cold load of the Play page: a new browser context has no files in its cache.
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

// Asks the server until it answers. Rejects when it stops first, or after 10 seconds.
async function waitForServer(server) {
  let hasStopped = false;
  server.once("exit", () => {
    hasStopped = true;
  });
  for (let attempt = 0; attempt < 50 && !hasStopped; attempt++) {
    try {
      await fetch(BASE_URL);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error("The server did not start.");
}

// A server on its own seeded database.
async function startServer(databaseFile) {
  const env = { ...process.env, PORT: String(PORT), DATABASE_FILE: databaseFile };
  const seed = spawnSync(process.execPath, ["--env-file-if-exists=.env", "server/src/db/seed.js"], {
    env,
    encoding: "utf8",
  });
  if (seed.status !== 0) {
    throw new Error(`The seed failed:\n${seed.stderr}`);
  }
  // Its errors show in this terminal. Its other output is not read, so it goes nowhere.
  const server = spawn(process.execPath, ["--env-file-if-exists=.env", "server/src/server.js"], {
    env,
    stdio: ["ignore", "ignore", "inherit"],
  });
  await waitForServer(server);
  return server;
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
    console.log(
      `Load, ${CPU_SLOWDOWN}x slower processor:`,
      JSON.stringify(await measureLoad(page)),
    );

    const nextButton = page.getByRole("button", { name: NEXT_BUTTON_NAME });
    const answerCard = page.getByRole("button", { name: ANSWER_CARD_NAME }).first();
    for (let vote = 1; vote <= VOTES; vote++) {
      await answerCard.waitFor();
      console.log(`Vote ${vote}:`, JSON.stringify(await measureVote(page, answerCard, nextButton)));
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
