// Measures the speed of the Play page on a phone screen with a 4x slower processor: the load,
// then the frames of 3 votes: a pull, a leave, a pull. A pull takes the bend, a leave goes straight on.
// Each vote runs until the drive, the hit and the results are done. After each vote, "Next dilemma"
// drives the tram on to the next scene: its frames count too. Then the same for the question with
// passengers, where a pull derails the tram: the scene with the most parts.
// Run `npm run build` first. The game has a database in memory, so the votes do not land in the dev database.
// The image limits (docs/code-notes.md) hold for every tram, so the images are measured for each.
// Run: npm run speed
import { TRAMS } from "../client/src/components/scene/tram/trams.js";
import { addStarterDilemmas, startGame, stopGame } from "./start-game.js";

const CPU_SLOWDOWN = 4;
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};
const VOTES = 3;
// The time for one frame at 60 fps. A slower frame is under 60 fps. On a faster screen (120 Hz), a
// frame of 9 ms or more misses a refresh already, so the count is a floor.
const FRAME_BUDGET_MS = 17;
// After the results show, the tram drives on a little: measure this long more.
const AFTER_RESULTS_MS = 1500;
// The drive on to the next scene takes about 2 seconds after either vote on a phone, and about 2.6 seconds
// after the derail: measure this long after the click.
const DRIVE_ON_MS = { vote: 2300, derail: 2900 };
// The answers on the two cards, the same for every dilemma.
const PULL_CARD_NAME = /Pull it/;
const LEAVE_CARD_NAME = /Leave it/;
const NEXT_BUTTON_NAME = /Next dilemma|See your verdict/;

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

// From the click until the tram has driven past the people.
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

// From the click on "Next dilemma" until the tram waits at the next scene.
async function measureDriveOn(page, nextButton, driveOnMs) {
  await nextButton.hover();
  await page.evaluate(startRecording);
  await page.waitForTimeout(300);
  await nextButton.click();
  await page.waitForTimeout(driveOnMs);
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

// The images of a cold load of the Play page with each tram, by day and by night: each game gets a
// random tram, and each tram brings the backdrop of its own city.
async function measureImagesOfEachTram(browser, baseUrl) {
  const results = {};
  for (const colorScheme of ["light", "dark"]) {
    for (const tram of TRAMS) {
      const context = await browser.newContext({ ...PHONE, colorScheme });
      await context.addInitScript((city) => localStorage.setItem("tram", city), tram);
      const { imageKb } = await measureLoad(await context.newPage(), baseUrl);
      results[`${tram} ${colorScheme === "light" ? "day" : "night"}`] = imageKb;
      await context.close();
    }
  }
  return results;
}

// Answers every dilemma before the one with passengers without the page, and opens the page there.
async function goToDerail(page, baseUrl) {
  const response = await page.request.get(baseUrl + "/api/dilemmas");
  for (const dilemma of await response.json()) {
    if (dilemma.options.some((option) => option.trackLabel.includes("passengers"))) {
      break;
    }
    const data = { optionId: dilemma.options[0].id };
    await page.request.post(`${baseUrl}/api/dilemmas/${dilemma.id}/votes`, { data });
  }
  await page.goto(baseUrl + "/play");
  await page.waitForLoadState("networkidle");
}

async function main() {
  try {
    const { browser, origin: baseUrl } = await startGame();
    await addStarterDilemmas();
    console.log(
      "Images of the first dilemma, KB:",
      JSON.stringify(await measureImagesOfEachTram(browser, baseUrl)),
    );
    const context = await browser.newContext(PHONE);
    const page = await context.newPage();
    const devTools = await context.newCDPSession(page);
    await devTools.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
    console.log(
      `Load, ${CPU_SLOWDOWN}x slower processor:`,
      JSON.stringify(await measureLoad(page, baseUrl)),
    );

    const nextButton = page.getByRole("button", { name: NEXT_BUTTON_NAME });
    for (let vote = 1; vote <= VOTES; vote++) {
      const isPull = vote % 2 === 1;
      const name = isPull ? PULL_CARD_NAME : LEAVE_CARD_NAME;
      const card = page.getByRole("button", { name });
      await card.waitFor();
      const result = await measureVote(page, card, nextButton);
      console.log(`Vote ${vote}, ${isPull ? "pull" : "leave"}:`, JSON.stringify(result));
      const driveOn = await measureDriveOn(page, nextButton, DRIVE_ON_MS.vote);
      console.log(`Drive on ${vote}:`, JSON.stringify(driveOn));
    }

    await goToDerail(page, baseUrl);
    const pullCard = page.getByRole("button", { name: PULL_CARD_NAME });
    const derail = await measureVote(page, pullCard, nextButton);
    console.log("Derail:", JSON.stringify(derail));
    const driveOn = await measureDriveOn(page, nextButton, DRIVE_ON_MS.derail);
    console.log("Drive on after the derail:", JSON.stringify(driveOn));
  } finally {
    await stopGame();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
