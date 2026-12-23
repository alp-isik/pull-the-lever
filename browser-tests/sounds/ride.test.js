// The sounds of the ride in the tram (client/src/components/scene/ride/): each one comes with its motion.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  closePage,
  getKind,
  getSounds,
  MAX_LATE_MS,
  openLoudPage,
  waitForSound,
} from "./player.js";

const RIDE_FILES = 6;
const getButton = (page) => page.getByRole("button", { name: "Change the trolley and the city" });

// Rides once. Returns the sounds, with their times from the bell. isHurried: a second press.
async function ride(page, isHurried) {
  await getButton(page).hover();
  await page.waitForFunction(
    (count) => window.loaded.filter((name) => /^(step|door|land|skid)/.test(name)).length === count,
    RIDE_FILES,
  );
  await getButton(page).click();
  await waitForSound(page, "bell");
  if (isHurried) {
    await page.waitForTimeout(500);
    await getButton(page).click();
  }
  await page.waitForFunction(() => document.querySelector(".scene-rider"));
  await page.waitForFunction(() => !document.querySelector(".scene-rider"));
  await page.waitForTimeout(300);
  const sounds = await getSounds(page);
  const bell = sounds.find(({ name }) => name === "bell");
  return sounds.map((sound) => ({ ...sound, at: sound.at - bell.at, end: sound.end - bell.at }));
}

test("the bell, 5 steps, the door, the tram, the door, 5 steps back and the slide to a stop", async () => {
  const page = await openLoudPage();
  const sounds = await ride(page, false);
  const steps = Array(5).fill("step");
  // The door opens while he still runs.
  assert.deepEqual(
    sounds.map(getKind).filter((kind) => !["click", "step"].includes(kind)),
    ["bell", "door", "land", "rails-loop", "door", "skid"],
  );
  assert.deepEqual(
    sounds.map(getKind).filter((kind) => kind === "step"),
    [...steps, ...steps],
  );
  // The same number of steps, softer near the tram than at the lever, and never one version twice in a row.
  const played = sounds.filter((sound) => getKind(sound) === "step");
  assert.ok(played[0].loudness > played[4].loudness && played[5].loudness < played[9].loudness);
  assert.ok(played.every(({ name }, index) => name !== played[index - 1]?.name));
  const gaps = played.slice(1, 5).map(({ at }, index) => at - played[index].at);
  assert.ok(gaps.every((gap) => Math.abs(gap - 80) < MAX_LATE_MS));
  const rails = sounds.find(({ name }) => name === "rails-loop");
  // The rails stop when the new tram stands.
  assert.ok(Math.abs(rails.end - 2200) < 3 * MAX_LATE_MS, `the rails end at ${rails.end} ms`);
  await closePage(page);
});

test("the sounds hurry with him", async () => {
  const page = await openLoudPage();
  const sounds = await ride(page, true);
  assert.equal(sounds.filter((sound) => getKind(sound) === "step").length, 10);
  const last = sounds.findLast((sound) => getKind(sound) === "step");
  // 0.5 s as before, and the rest at double speed.
  assert.ok(last.at < 1900, `the last step comes at ${last.at} ms`);
  await closePage(page);
});

test("leaving in the middle: no step and no rails after that", async () => {
  const page = await openLoudPage();
  await getButton(page).click();
  await waitForSound(page, "rails-loop");
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.waitForTimeout(700);
  const count = (await getSounds(page)).length;
  assert.ok((await getSounds(page)).every(({ end }) => end < Infinity));
  await page.waitForTimeout(2500);
  assert.equal((await getSounds(page)).length, count);
  await closePage(page);
});

// Behind another tab a page gets only one frame a second here, so many moments of the ride end in the same frame.
test("a ride in a tab behind another one: the sounds that it missed do not come all at once", async () => {
  const page = await openLoudPage();
  await getButton(page).click();
  await waitForSound(page, "bell");
  const otherTab = await page.context().newPage();
  await otherTab.bringToFront();
  await otherTab.waitForTimeout(6000);
  await page.bringToFront();
  await page.waitForFunction(() => !document.querySelector(".scene-rider"));
  const sounds = await getSounds(page);
  const isShort = (sound) => ["step", "door", "land", "skid"].includes(getKind(sound));
  for (const { at } of sounds.filter(isShort)) {
    const together = sounds.filter((sound) => isShort(sound) && Math.abs(sound.at - at) < 10);
    assert.ok(together.length <= 2, `${together.map(({ name }) => name).join(", ")} at once`);
  }
  const rails = sounds.filter(({ name }) => name === "rails-loop");
  assert.ok(
    rails.every(({ end }) => end < Infinity),
    "the rails stop",
  );
  await closePage(page);
});
