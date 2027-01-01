// No sound before the first click, a hidden tab, and a game without its sound files.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getAnswer, getNextButton } from "../helpers/steps.js";
import {
  closePage,
  forgetSounds,
  getKinds,
  getSounds,
  MUSIC,
  openLoudPage,
  openPage,
  SHORT_SOUND_COUNT,
  SILENCE,
  waitForMusicLevel,
  waitForSound,
} from "./player.js";

test("no sound and no warning before the first click, then the music from the Play button", async () => {
  const page = await openPage({ path: "/" });
  await page.waitForFunction((count) => window.loaded.length === count, SHORT_SOUND_COUNT);
  await page.mouse.move(5, 300);
  assert.deepEqual(await getSounds(page), []);
  assert.deepEqual(page.messages, []);
  await page.getByRole("link", { name: "Play", exact: true }).press("Enter");
  await waitForSound(page, MUSIC);
  // The very first press makes no click: the sound starts after it.
  assert.deepEqual(await getKinds(page), [MUSIC]);
  await waitForMusicLevel(page);
  // Another page: the music fades out.
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.waitForFunction((silence) => window.getLevel() < silence, SILENCE);
  await closePage(page);
});

test("a hidden tab is silent, and the music goes on when it is back", async () => {
  const page = await openLoudPage();
  const setHidden = (isHidden) =>
    page.evaluate((isHidden) => {
      Object.defineProperty(document, "hidden", { value: isHidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, isHidden);
  await getAnswer(page, "bottom").click();
  await setHidden(true);
  await page.waitForFunction(() => window.audio.state === "suspended");
  await forgetSounds(page);
  await getNextButton(page).waitFor();
  assert.deepEqual(await getSounds(page), []);
  await setHidden(false);
  await waitForMusicLevel(page);
  await closePage(page);
});

// What a page can lack, and how to take it away before it opens.
const LACKS = {
  "no sound file": (context) => context.route("**/*.mp3", (route) => route.abort()),
  "a wrong answer for each sound file": (context) =>
    context.route("**/*.mp3", (route) => route.fulfill({ status: 404, body: "Not found" })),
  "no Web Audio": (context) =>
    context.addInitScript(() => {
      delete window.AudioContext;
    }),
  "a sound that can not start": (context) =>
    context.addInitScript(() => {
      window.AudioContext = class {
        constructor() {
          throw new DOMException("No sound here.", "NotSupportedError");
        }
      };
    }),
};

for (const [name, prepare] of Object.entries(LACKS)) {
  test(`${name}: the game plays on in silence`, async () => {
    const page = await openPage({ prepare });
    await getAnswer(page, "bottom").hover();
    await getAnswer(page, "bottom").click();
    await getNextButton(page).click();
    await page.getByText("Second?").waitFor();
    await page.getByRole("button", { name: "Turn the sound off" }).click();
    await page.getByRole("button", { name: "Turn the sound on" }).click();
    await page.getByRole("slider", { name: "Volume" }).press("ArrowLeft");
    assert.deepEqual(await getSounds(page), []);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });
}

test("sounds that did not load come back when the connection does", async () => {
  let isDown = true;
  const page = await openPage({
    prepare: (context) =>
      context.route("**/*.mp3", (route) => (isDown ? route.abort() : route.continue())),
  });
  await page.mouse.click(5, 400);
  await getAnswer(page, "top").hover();
  await page.waitForTimeout(600);
  assert.deepEqual(await getSounds(page), []);
  isDown = false;
  // The music asks again at the next press, and it waits for every short sound.
  await page.mouse.click(5, 400);
  await waitForSound(page, MUSIC);
  await getAnswer(page, "top").hover();
  await waitForSound(page, "man-scared");
  await page.context().close();
});

test("the browser may keep a sound file for a year", async () => {
  const page = await openPage({ path: "/" });
  const response = await page.waitForResponse(/\.mp3$/);
  assert.match(response.headers()["cache-control"], /max-age=31536000, immutable/);
  assert.equal(response.headers()["content-type"], "audio/mpeg");
  await closePage(page);
});
