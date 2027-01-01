// The rewind in the scene: every part goes back the way it came, on one clock, and ends where it was before the vote.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIVE_PEOPLE, PASSENGERS, YOU } from "../../scripts/start-game.js";
import { addMeasures } from "../helpers/scene-measures.js";
import { PHONE, WIDE_LAPTOP } from "../helpers/screens.js";
import {
  getAnswer,
  getNextButton,
  getSavedTram,
  waitForDrive,
  waitForMood,
} from "../helpers/steps.js";
import { getRewind, openQuestion, page, rewind, TRAM, vote, waitForQuestion } from "./player.js";

const LONGEST_MS = 3000;
// The mouse is off the answers for this long before the people are calm and the hand is off the lever.
const SETTLE_MS = 1500;

const ONE_STRANGER = { label: "1 stranger", people: 1 };
// Every kind of question, and the track that the player picks.
const QUESTIONS = {
  "a pull": { side: "bottom" },
  "a leave": { side: "top" },
  "a pull on a car": { side: "bottom", bottom: { label: "Your car", people: 1 } },
  "a leave on a bag of money": { side: "top", top: { label: "Bag of money", people: 1 } },
  "a derail with passengers": { side: "bottom", bottom: PASSENGERS },
  "the player on the track": { side: "bottom", top: ONE_STRANGER, bottom: YOU },
  "the player on the track, spared": { side: "top", top: ONE_STRANGER, bottom: YOU },
};

// Where everything is that the drive moves, shows or hides. The wriggle of the people never stops, so it is not here.
function readScene() {
  const parts = [
    ".scene-stage",
    ".scene-drop",
    ".scene-tram-move",
    ".scene-tram-view",
    ".scene-round .scene-lever-arm",
    ".scene-round .scene-lever-green",
    ".scene-round .scene-player",
    ".scene-round .scene-player-frame",
    ".scene-round .scene-lever-alone",
    ".scene-round .scene-lever-move",
    ".scene-round .scene-lever-shadow",
    ".scene-round .scene-player > ellipse",
    ".scene-round .scene-doll-spot",
    ".scene-round .scene-doll-knock",
    ".scene-round .scene-dead",
    ".scene-round .scene-blood",
    ".scene-round .scene-thing-move",
    ".scene-round .scene-thing-squash",
    ".scene-round .scene-thing-whole",
    ".scene-round .scene-thing-broken",
    ".scene-round .scene-thing-grass",
    ".scene-round .scene-note",
    ".scene-round .scene-wreck",
    ".scene-round .scene-dust",
    ".scene-round .scene-picture",
    "[data-blade]",
    ".scene-tile",
  ];
  return parts.flatMap((selector) =>
    [...document.querySelectorAll(selector)].map((part, index) => {
      const { transform, opacity } = getComputedStyle(part);
      const numbers = transform.match(/-?[\d.]+(e-?\d+)?/g) ?? [1, 0, 0, 1, 0, 0];
      const place = numbers.map((number) => Number(number).toFixed(1)).join(" ");
      return `${selector} ${index}: ${place}, ${Number(opacity).toFixed(2)}`;
    }),
  );
}

// Moves the mouse away, and waits until the people are calm.
async function rest() {
  await page.mouse.move(5, 5);
  await page.waitForTimeout(SETTLE_MS);
}

for (const [name, { side, ...tracks }] of Object.entries(QUESTIONS)) {
  for (const viewport of [WIDE_LAPTOP, PHONE]) {
    test(`${name} goes back to how it was, on ${viewport.width} x ${viewport.height}`, async () => {
      await openQuestion({ ...tracks, viewport });
      await rest();
      const before = await page.evaluate(readScene);
      await vote(side);
      const start = Date.now();
      await rewind();
      assert.ok(Date.now() - start < LONGEST_MS + 200);
      await rest();
      assert.deepEqual(await page.evaluate(readScene), before);
      // The question works as before: the same drive, with a result at its end.
      await vote(side);
    });
  }

  test(`${name} shows the same pictures backwards`, async () => {
    await openQuestion(tracks);
    await addMeasures(page);
    await page.evaluate(`void (window.readScene = ${readScene})`);
    await getAnswer(page, side).click();
    await waitForDrive(page);
    // The faces of the vote come in the first moments, on a clock of their own.
    await page.waitForFunction(() => {
      const isFace = ({ transitionProperty }) => transitionProperty === "--picture";
      return !document.getAnimations().some(isFace);
    });
    // drivenMs: how long the drive took when the film runs back, or null when it runs forward.
    const readFilm = (drivenMs) =>
      page.evaluate((drivenMs) => {
        window.scene.pause();
        const { drive } = window.scene;
        // Never on the moment where one picture of the lever takes the place of another.
        const times = [30, 90, 150, 210, 330, 700, 1100, 1500, 1900, 2300];
        const pictures = times.map((ms) => {
          window.scene.showTime(drivenMs === null ? ms : drivenMs - ms);
          return window.readScene();
        });
        const speeds = drive.map(({ playbackRate }) => playbackRate);
        const endMs = Math.max(...drive.map(({ effect }) => effect.getComputedTiming().endTime));
        drive.forEach((animation) => animation.finish());
        return { pictures, speeds, endMs };
      }, drivenMs);
    const { pictures: forward, endMs } = await readFilm(null);
    await getNextButton(page).waitFor();
    await getRewind().click();
    const { pictures: backward, speeds } = await readFilm(endMs);
    assert.deepEqual(backward, forward);
    assert.ok(speeds.length > 5 && speeds.every((speed) => speed === speeds[0] && speed >= 1));
  });
}

test("a rewind in the middle of the drive starts from where everything is", async () => {
  await openQuestion();
  await getAnswer(page, "top").click();
  await getNextButton(page).waitFor();
  // The first person is hit, and the tram still drives.
  const getTramX = () =>
    page.evaluate(() => {
      const tram = document.querySelector(".scene-tram-move");
      return new DOMMatrix(getComputedStyle(tram).transform).e;
    });
  await getRewind().evaluate((button) => {
    window.places = [];
    const tram = document.querySelector(".scene-tram-move");
    const note = () => {
      window.places.push(new DOMMatrix(getComputedStyle(tram).transform).e);
      requestAnimationFrame(note);
    };
    note();
    button.click();
  });
  await waitForQuestion();
  const places = await page.evaluate(() => window.places);
  assert.ok(places.every((x, index) => index < 2 || x <= places[index - 1] + 0.5));
  const steps = places.slice(1).map((x, index) => Math.abs(x - places[index]));
  // Its top speed is 900 units a second, and a slow frame can take 100 ms.
  assert.ok(Math.max(...steps) < 300, `a jump of ${Math.max(...steps)}`);
  assert.equal(Math.round(await getTramX()), Math.round(places.at(-1)));
});

test("after a crash the same trolley is whole again, and the game keeps it", async () => {
  const getCities = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-view="0"] .scene-tram-picture')].map(
        (image) => image.href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
      ),
    );
  await openQuestion({ bottom: PASSENGERS });
  await vote("bottom");
  assert.notEqual(await getSavedTram(page), TRAM);
  await rewind();
  assert.equal(await getSavedTram(page), TRAM);
  await vote("top");
  await getNextButton(page).click();
  await page.getByText("Second?").waitFor();
  assert.deepEqual(await getCities(), [TRAM]);
  assert.equal(await getSavedTram(page), TRAM);
});

test("after a pull and the drive on, the next question goes back only to its own start", async () => {
  await openQuestion();
  await vote("bottom");
  await getNextButton(page).click();
  await page.getByText("Second?").waitFor();
  await page.waitForTimeout(3500);
  await rest();
  const before = await page.evaluate(readScene);
  await vote("bottom");
  await rewind();
  await rest();
  assert.deepEqual(await page.evaluate(readScene), before);
});

test("with less motion it cuts back at once", async () => {
  await openQuestion({ reducedMotion: "reduce", bottom: PASSENGERS });
  await rest();
  const before = await page.evaluate(readScene);
  await vote("bottom");
  // In the same frame as the press: nothing in between is ever painted.
  await getRewind().evaluate((button) => button.click());
  assert.ok(await page.getByText("Pick a track.", { exact: true }).isVisible());
  await rest();
  assert.deepEqual(await page.evaluate(readScene), before);
  await vote("top");
});

test("a turn of the phone in the middle of a rewind cuts to the open question", async () => {
  await openQuestion({ viewport: PHONE });
  await vote("bottom");
  await getRewind().click();
  await page.waitForTimeout(300);
  await page.setViewportSize({ width: 844, height: 1200 });
  await waitForQuestion();
  await page.waitForTimeout(300);
  const deadShown = await page.evaluate(() =>
    [...document.querySelectorAll(".scene-dead")].some(
      (dead) => getComputedStyle(dead).opacity > 0.1,
    ),
  );
  assert.equal(deadShown, false);
  await vote("top");
  // The next rewind is a film again.
  await getRewind().click();
  await page.waitForTimeout(200);
  assert.equal(await page.getByText("Pick a track.", { exact: true }).count(), 0);
  await waitForQuestion();
});

test("the people react to the mouse again after a rewind", async () => {
  await openQuestion({ top: FIVE_PEOPLE });
  await vote("top");
  await rewind();
  await getAnswer(page, "bottom").hover();
  await waitForMood(page, "bottom", "scared");
  // The lever leans.
  await page.waitForFunction(
    () =>
      !getComputedStyle(
        document.querySelector(".scene-round .scene-lever-arm"),
      ).transform.startsWith("matrix(1, 0,"),
  );
});
