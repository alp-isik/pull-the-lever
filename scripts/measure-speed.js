// Measures the speed of the Play page on a phone screen with a 4x slower processor: the load,
// then the frames of 3 votes: Bottom, Top, Bottom. A Bottom vote pulls the lever and takes the bend,
// a Top vote does not. Each vote runs until the drive, the hit and the results are done. After each
// vote, "Next dilemma" drives the tram on to the next scene: its frames count too.
// Run `npm run build` first. The script starts its own server on a seeded database in the temp
// folder, so the votes do not land in the dev database, on a port that no other program uses.
// Run: npm run speed
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const CPU_SLOWDOWN = 4;
const VOTES = 3;
// The time for one frame at 60 fps. A slower frame is under 60 fps. On a faster screen (120 Hz), a
// frame of 9 ms or more misses a refresh already, so the count is a floor.
const FRAME_BUDGET_MS = 17;
// After the results show, the train drives on a little: measure this long more.
const AFTER_RESULTS_MS = 1500;
// The drive on to the next scene takes about 1.5 seconds after a Top vote, and about 5 after a
// Bottom vote, when the tram backs out of the side track first: measure this long after the click.
const DRIVE_ON_MS = { top: 1500, bottom: 5200 };
// The answer cards start with their side label (SIDE_LABELS in PlayPage.jsx).
const BOTTOM_CARD_NAME = /^Bottom/;
const TOP_CARD_NAME = /^Top/;
const NEXT_BUTTON_NAME = /Next dilemma|See your results/;

// Records the time between frames, and the frames over 50 ms (the Long Animation Frames API),
// until stopRecording() is called in the page. Runs in the page.
function startRecording() {
  const startTime = performance.now();
  window.speedCheck = { frameTimes: [], longFrames: [], isRecording: true, addLongFrames };
  let lastTime = startTime;
  function onFrame(now) {
    window.speedCheck.frameTimes.push(now - lastTime);
    lastTime = now;
    if (window.speedCheck.isRecording) {
      requestAnimationFrame(onFrame);
    }
  }
  requestAnimationFrame(onFrame);
  function addLongFrames(frames) {
    for (const frame of frames) {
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
  }
  window.speedCheck.observer = new PerformanceObserver((list) => addLongFrames(list.getEntries()));
  window.speedCheck.observer.observe({ type: "long-animation-frame" });
}

// The observer stops too, so the next recording does not get its frames. It takes the frames it
// has not reported yet first. Runs in the page.
function stopRecording() {
  const { frameTimes, longFrames, observer, addLongFrames } = window.speedCheck;
  window.speedCheck.isRecording = false;
  addLongFrames(observer.takeRecords());
  observer.disconnect();
  return { frameTimes, longFrames };
}

// The frames of one recording, from the frames the page recorded.
async function getFrameReport(page) {
  const recorded = await page.evaluate(stopRecording);
  // The first time runs from the start of the recording, not from a frame.
  const frameTimes = recorded.frameTimes.slice(1);
  return {
    slowestFrameMs: Math.round(Math.max(0, ...frameTimes)),
    framesOver17ms: frameTimes.filter((time) => time > FRAME_BUDGET_MS).length,
    longFrames: recorded.longFrames,
  };
}

// From the click until the train has driven past the people.
async function measureVote(page, card, nextButton) {
  // The mouse goes onto the card first, so the hover look is not part of the click frame.
  await card.hover();
  await page.evaluate(startRecording);
  // Some frames before the click too, so a slow click frame is not the first one.
  await page.waitForTimeout(300);
  await card.click();
  await nextButton.waitFor();
  await page.waitForTimeout(AFTER_RESULTS_MS);
  return getFrameReport(page);
}

// From the click on "Next dilemma" until the tram waits at the next scene. side: the last vote.
async function measureDriveOn(page, nextButton, side) {
  await nextButton.hover();
  await page.evaluate(startRecording);
  await page.waitForTimeout(300);
  await nextButton.click();
  await page.waitForTimeout(DRIVE_ON_MS[side]);
  return getFrameReport(page);
}

// The times of a cold load of the Play page: a new browser context has no files in its cache.
async function measureLoad(page, baseUrl) {
  await page.goto(baseUrl + "/play");
  await page.locator("main button").first().waitFor();
  // The scene's images come in after the page shows.
  await page.waitForLoadState("networkidle");
  return page.evaluate(async () => {
    // The paint entry can come a moment after the page shows. null when none comes in 5 seconds.
    const paint = await new Promise((resolve) => {
      const observer = new PerformanceObserver((list) => {
        const entry = list.getEntriesByName("first-contentful-paint")[0];
        if (entry) {
          clearTimeout(timer);
          observer.disconnect();
          resolve(entry);
        }
      });
      const timer = setTimeout(() => {
        observer.disconnect();
        resolve(null);
      }, 5000);
      observer.observe({ type: "paint", buffered: true });
    });
    // The page shows in a fallback font while the web font loads. A file counts only once it is in.
    await document.fonts.ready;
    const files = performance.getEntriesByType("resource");
    const kilobytes = (pattern) =>
      Math.round(
        files
          .filter((file) => pattern.test(file.name))
          .reduce((sum, file) => sum + file.transferSize, 0) / 1024,
      );
    return {
      firstPaintMs: paint === null ? null : Math.round(paint.startTime),
      scriptKb: kilobytes(/\.js/),
      cssKb: kilobytes(/\.css/),
      fontKb: kilobytes(/\.woff2/),
      imageKb: kilobytes(/\.webp/),
    };
  });
}

// A port that no program uses now: the system picks one.
async function findFreePort() {
  const probe = createServer();
  probe.listen(0);
  await once(probe, "listening");
  const { port } = probe.address();
  probe.close();
  await once(probe, "close");
  return port;
}

// True when a server answers at baseUrl.
async function isServerUp(baseUrl) {
  try {
    const response = await fetch(baseUrl);
    return response.ok;
  } catch {
    return false;
  }
}

// Asks the server until it answers. Rejects when it stops first, or after 10 seconds.
async function waitForServer(server, baseUrl) {
  for (let attempt = 0; attempt < 50 && server.exitCode === null; attempt++) {
    if (await isServerUp(baseUrl)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("The server did not start.");
}

// Windows keeps the database file locked until the server has stopped.
async function stopServer(server) {
  if (server.exitCode !== null || server.signalCode !== null) {
    return;
  }
  const stopped = once(server, "exit");
  server.kill();
  await stopped;
}

// A server on its own seeded database, on port.
async function startServer(databaseFile, port) {
  const env = { ...process.env, PORT: String(port), DATABASE_FILE: databaseFile };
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
  try {
    await waitForServer(server, `http://localhost:${port}`);
  } catch (error) {
    await stopServer(server);
    throw error;
  }
  return server;
}

async function main() {
  if (!existsSync("client/dist/index.html")) {
    console.error("Run npm run build first.");
    process.exit(1);
  }
  const tempFolder = mkdtempSync(path.join(tmpdir(), "pull-the-lever-speed-"));
  let server = null;
  let browser = null;
  try {
    const port = await findFreePort();
    server = await startServer(path.join(tempFolder, "speed.db"), port);
    browser = await chromium.launch({ channel: "chrome" });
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
      JSON.stringify(await measureLoad(page, `http://localhost:${port}`)),
    );

    const nextButton = page.getByRole("button", { name: NEXT_BUTTON_NAME });
    for (let vote = 1; vote <= VOTES; vote++) {
      const isBottom = vote % 2 === 1;
      const name = isBottom ? BOTTOM_CARD_NAME : TOP_CARD_NAME;
      const card = page.getByRole("button", { name });
      await card.waitFor();
      const result = await measureVote(page, card, nextButton);
      console.log(`Vote ${vote}, ${isBottom ? "Bottom" : "Top"}:`, JSON.stringify(result));
      const driveOn = await measureDriveOn(page, nextButton, isBottom ? "bottom" : "top");
      console.log(`Drive on ${vote}:`, JSON.stringify(driveOn));
    }
  } finally {
    if (browser !== null) {
      await browser.close();
    }
    if (server !== null) {
      await stopServer(server);
    }
    rmSync(tempFolder, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
