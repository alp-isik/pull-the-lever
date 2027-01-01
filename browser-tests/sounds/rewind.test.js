// The sound of a rewind: a tape that gets faster and stops at the end, and nothing of the drive.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getAnswer, getNextButton } from "../helpers/steps.js";
import {
  closePage,
  forgetSounds,
  getKinds,
  getSounds,
  openLoudPage,
  waitForMusicLevel,
  waitForSound,
} from "./player.js";

const getRewind = (page) => page.getByRole("button", { name: /Rewind/ });

// Returns the frame where the question is open again, in milliseconds. The page notes it itself: from outside it would
// be seen late.
async function waitForOpenQuestion(page) {
  const frame = await page.waitForFunction(
    () => document.body.innerText.includes("Pick a track.") && performance.now(),
  );
  return frame.jsonValue();
}

// A vote, and a press on "Rewind" as soon as it is there. The tram still drives then: its rails and the hits that are
// left stop too.
async function startRewind(page) {
  await getAnswer(page, "top").click();
  await getNextButton(page).waitFor();
  await page.mouse.move(5, 5);
  await forgetSounds(page);
  await getRewind(page).click();
}

// The tape drops to a stop in the moment that the rewind ends. Returns how long that is heard, in seconds.
async function checkTape(page) {
  const end = await waitForOpenQuestion(page);
  await page.waitForTimeout(1000);
  assert.deepEqual(await getKinds(page), ["click", "rewind", "rewind-stop"]);
  const [, climb, stop] = await getSounds(page);
  assert.ok(climb.end < end + 200, `it is heard ${climb.end - end} ms after the rewind`);
  assert.ok(Math.abs(stop.at - end) < 100, `the stop comes ${stop.at - end} ms after the rewind`);
  return (stop.end - stop.at) / 1000;
}

test("a rewind sounds like a tape that stops at its end, and the music comes back after it", async () => {
  const page = await openLoudPage();
  await startRewind(page);
  const shortStop = await checkTape(page);
  await page.waitForFunction(() => window.musicGain.gain.value > 0.9);
  await waitForMusicLevel(page);
  // After the whole drive the tape gets faster, so it takes longer to stop.
  await getAnswer(page, "top").click();
  await getNextButton(page).waitFor();
  await page.waitForTimeout(2500);
  await page.mouse.move(5, 5);
  await forgetSounds(page);
  await getRewind(page).click();
  const longStop = await checkTape(page);
  assert.ok(shortStop > 0.3 && shortStop < longStop, `${shortStop} s, then ${longStop} s`);
  assert.ok(longStop < 0.9, `${longStop} s`);
  await closePage(page);
});

test("a player who leaves in the middle of a rewind does not hear the tape stop", async () => {
  const page = await openLoudPage();
  await startRewind(page);
  await waitForSound(page, "rewind");
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.waitForTimeout(3000);
  const sounds = await getSounds(page);
  assert.ok(!sounds.some(({ name }) => name === "rewind-stop"));
  const climb = sounds.find(({ name }) => name === "rewind");
  assert.ok(climb.end - climb.at < 1000, `it is heard for ${climb.end - climb.at} ms`);
  await closePage(page);
});

test("a player who turns the sound off in the middle of a rewind does not hear the tape stop", async () => {
  const page = await openLoudPage();
  await startRewind(page);
  await waitForSound(page, "rewind");
  await page.getByRole("button", { name: "Turn the sound off" }).click();
  await waitForOpenQuestion(page);
  await page.waitForTimeout(300);
  assert.ok(!(await getKinds(page)).includes("rewind-stop"));
  await closePage(page);
});

test("a rewind with less motion is silent", async () => {
  const page = await openLoudPage({ reducedMotion: "reduce" });
  await getAnswer(page, "top").click();
  await getNextButton(page).waitFor();
  await forgetSounds(page);
  await getRewind(page).click();
  await page.waitForTimeout(500);
  assert.deepEqual(await getKinds(page), ["click"]);
  await closePage(page);
});
