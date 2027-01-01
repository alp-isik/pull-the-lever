// The sound button and the volume slider.
import assert from "node:assert/strict";
import { test } from "node:test";
import { SMALL_PHONE, TOUCH_PHONE } from "../helpers/screens.js";
import { getAnswer } from "../helpers/steps.js";
import {
  closePage,
  forgetSounds,
  getSounds,
  MUSIC,
  openLoudPage,
  SILENCE,
  waitForMusicLevel,
  waitForSound,
} from "./player.js";

// The master gain with the slider at the top: the loudest that the game may get.
const MAX_GAIN = 0.75;

test("the sound button: all off at once, saved for the next visit, and on again", async () => {
  const page = await openLoudPage();
  const turnOff = page.getByRole("button", { name: "Turn the sound off" });
  const turnOn = page.getByRole("button", { name: "Turn the sound on" });
  await waitForMusicLevel(page);
  await turnOff.click();
  await page.waitForTimeout(400);
  assert.ok((await page.evaluate(() => window.getLevel())) < SILENCE);
  await forgetSounds(page);
  await getAnswer(page, "bottom").hover();
  await page.waitForTimeout(500);
  assert.deepEqual(await getSounds(page), []);

  // After a reload it stays off, and no sound file loads.
  await page.reload();
  await turnOn.waitFor();
  await page.getByRole("button", { name: /Switch to/ }).click();
  await page.waitForTimeout(1000);
  assert.deepEqual(await getSounds(page), []);
  assert.deepEqual(await page.evaluate(() => window.loaded), []);

  await turnOn.click();
  await waitForSound(page, MUSIC);
  await waitForMusicLevel(page);
  await page.reload();
  await turnOff.waitFor();
  await closePage(page);
});

// The slider is always there for a screen reader. Waits until it also shows, or no longer.
async function waitForSlider(page, isShown) {
  await page.waitForFunction(
    (opacity) => {
      const slider = document.querySelector('input[aria-label="Volume"]');
      return getComputedStyle(slider.parentElement).opacity === opacity;
    },
    String(Number(isShown)),
  );
}

function getSlider(page) {
  return page.getByRole("slider", { name: "Volume" });
}

// Waits until the master gain has come to what the slider says. The sound starts a frame after the first key or click
// (sounds.js: wakeUpAfterFrame), and there is no master gain before that.
async function waitForGain(page, gain) {
  await page.waitForFunction(
    (gain) => window.master && Math.abs(window.master.gain.value - gain) < 0.002,
    gain,
  );
}

// A place on the slider: 0 is its left end, 1 its right end.
async function getSliderPoint(page, share) {
  const box = await getSlider(page).boundingBox();
  return { x: box.x + 18 + share * (box.width - 36), y: box.y + box.height / 2 };
}

for (const saved of [null, "500", "-1", "loud"]) {
  test(`a saved volume of ${saved}: the sound is as loud as the files allow, and no louder`, async () => {
    const page = await openLoudPage({
      prepare: (context) =>
        context.addInitScript((saved) => {
          if (saved !== null) {
            localStorage.setItem("volume", saved);
          }
        }, saved),
    });
    assert.equal(await page.evaluate(() => window.master.gain.value), MAX_GAIN);
    await page.getByRole("button", { name: "Turn the sound off" }).focus();
    await getSlider(page).press("ArrowRight");
    await page.waitForTimeout(300);
    assert.equal(await getSlider(page).inputValue(), "100");
    assert.ok((await page.evaluate(() => window.master.gain.value)) <= MAX_GAIN);
    await closePage(page);
  });
}

test("the volume with the keyboard, and after a reload", async () => {
  const page = await openLoudPage();
  const turnOff = page.getByRole("button", { name: "Turn the sound off" });
  const turnOn = page.getByRole("button", { name: "Turn the sound on" });
  await waitForSlider(page, false);
  // A screen reader finds it before it shows.
  assert.equal(await getSlider(page).count(), 1);
  // A key first: after a click, the browser does not show the focus that a script sets.
  await page.keyboard.press("Tab");
  await turnOff.focus();
  await waitForSlider(page, true);
  await page.keyboard.press("Tab");
  assert.ok(await getSlider(page).evaluate((slider) => slider === document.activeElement));
  await waitForSlider(page, true);
  for (let press = 0; press < 10; press++) {
    await page.keyboard.press("ArrowLeft");
  }
  assert.equal(await getSlider(page).getAttribute("aria-valuetext"), "50%");
  await waitForGain(page, MAX_GAIN / 4);

  await turnOff.press("Enter");
  assert.equal(await getSlider(page).inputValue(), "0");
  await waitForGain(page, 0);
  await page.reload();
  await turnOn.focus();
  assert.equal(await getSlider(page).inputValue(), "0");
  await turnOn.press("Enter");
  assert.equal(await getSlider(page).inputValue(), "50");
  await waitForGain(page, MAX_GAIN / 4);

  // The slider alone turns it off and on too.
  await getSlider(page).press("Home");
  await turnOn.waitFor();
  await getSlider(page).press("ArrowRight");
  await turnOff.waitFor();
  await waitForGain(page, MAX_GAIN * 0.05 ** 2);
  await closePage(page);
});

test("down to 0 with the arrow keys: the sound comes back as loud as before the slide", async () => {
  const page = await openLoudPage({
    prepare: (context) => context.addInitScript(() => localStorage.setItem("volume", "60")),
  });
  await getSlider(page).focus();
  for (let press = 0; press < 12; press++) {
    await page.keyboard.press("ArrowLeft");
  }
  assert.equal(await getSlider(page).inputValue(), "0");
  await page.getByRole("button", { name: "Turn the sound on" }).press("Enter");
  assert.equal(await getSlider(page).inputValue(), "60");
  await closePage(page);
});

test("Escape closes the slider, until the mouse or the focus leaves", async () => {
  const page = await openLoudPage();
  const button = page.getByRole("button", { name: "Turn the sound off" });
  // Escape without the slider does nothing for later.
  await page.keyboard.press("Escape");
  await button.hover();
  await waitForSlider(page, true);
  await page.keyboard.press("Escape");
  await waitForSlider(page, false);
  await page.mouse.move(5, 400);
  await button.hover();
  await waitForSlider(page, true);
  // After a click, a press of Escape somewhere else does not keep the slider closed.
  await button.click();
  await page.getByRole("button", { name: "Turn the sound on" }).click();
  await page.mouse.move(5, 400);
  await waitForSlider(page, false);
  await page.keyboard.press("Escape");
  await button.hover();
  await waitForSlider(page, true);
  await page.mouse.click(5, 400);
  await waitForSlider(page, false);

  await button.focus();
  await page.keyboard.press("Tab");
  await waitForSlider(page, true);
  await page.keyboard.press("Escape");
  await waitForSlider(page, false);
  // The focus never stays on a slider that nobody sees: it goes back to the button, and Tab goes on to
  // the theme switch.
  const hasFocus = (part) => part.evaluate((element) => element === document.activeElement);
  assert.ok(await hasFocus(button), "after Escape on the slider");
  await page.waitForTimeout(200);
  await waitForSlider(page, false);
  await page.keyboard.press("Tab");
  assert.ok(await hasFocus(page.getByRole("button", { name: /^Switch to/ })), "Tab after Escape");
  // The focus was away, so the slider is there again on the way back.
  await page.keyboard.press("Shift+Tab");
  assert.ok(await hasFocus(getSlider(page)));
  await waitForSlider(page, true);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Escape");
  await waitForSlider(page, false);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await waitForSlider(page, true);
  await closePage(page);
});

test("the mouse: the slider stays open during a drag, and moves nothing in the header", async () => {
  const page = await openLoudPage();
  const turnOff = page.getByRole("button", { name: "Turn the sound off" });
  const getHeader = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("header, header a, header button")].map((part) => {
        const { x, width, height } = part.getBoundingClientRect();
        return [x, width, height];
      }),
    );
  const headerBefore = await getHeader();
  await turnOff.hover();
  await waitForSlider(page, true);
  assert.deepEqual(await getHeader(), headerBefore);

  // Step by step, as a hand does it: the way from the button must not close it.
  const right = await getSliderPoint(page, 1);
  const left = await getSliderPoint(page, 0);
  await page.mouse.move(right.x, right.y, { steps: 15 });
  await page.mouse.down();
  await page.mouse.move(right.x - 20, right.y + 200, { steps: 5 });
  await waitForSlider(page, true);
  await page.mouse.move(left.x - 40, left.y + 200, { steps: 10 });
  assert.equal(await getSlider(page).inputValue(), "0");
  await page.mouse.up();
  await waitForGain(page, 0);

  // Back to the volume from before the slide.
  await page.getByRole("button", { name: "Turn the sound on" }).click();
  assert.equal(await getSlider(page).inputValue(), "100");
  await waitForGain(page, MAX_GAIN);
  // After a click on the button, the mouse that leaves is enough to close it.
  await page.mouse.move(5, 400);
  await waitForSlider(page, false);
  await closePage(page);
});

test("a phone has its own volume keys: a tap on the button only turns the sound off and on", async () => {
  const page = await openLoudPage({ ...TOUCH_PHONE, viewport: SMALL_PHONE });
  assert.ok(await page.evaluate(() => matchMedia("(any-hover: none)").matches));
  await page.getByRole("button", { name: "Turn the sound off" }).tap();
  await waitForGain(page, 0);
  assert.equal(await getSlider(page).count(), 0);
  await page.getByRole("button", { name: "Turn the sound on" }).tap();
  await waitForGain(page, MAX_GAIN);
  await closePage(page);
});
