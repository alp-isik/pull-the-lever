// The sound of a rewind: one short sound, and nothing of the drive.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getAnswer } from "../helpers/steps.js";
import {
  closePage,
  forgetSounds,
  getKinds,
  getNextButton,
  getSounds,
  openLoudPage,
  waitForMusicLevel,
} from "./player.js";

const getRewind = (page) => page.getByRole("button", { name: /Rewind/ });

test("a rewind has one soft sound of its own, and the music comes back after it", async () => {
  const page = await openLoudPage();
  await getAnswer(page, "top").click();
  await getNextButton(page).waitFor();
  await page.mouse.move(5, 5);
  await forgetSounds(page);
  // The tram still drives now: its rails and the hits that are left stop too.
  await getRewind(page).click();
  await page.getByText("Pick a track.", { exact: true }).waitFor();
  const end = await page.evaluate(() => performance.now());
  await page.waitForTimeout(1000);
  assert.deepEqual(await getKinds(page), ["click", "rewind"]);
  const [, sound] = await getSounds(page);
  assert.ok(sound.end < end + 200, `it is heard ${sound.end - end} ms after the rewind`);
  await page.waitForFunction(() => window.musicGain.gain.value > 0.9);
  await waitForMusicLevel(page);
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
