// The voices of the people while the player points at an answer: one fright, that starts with the faces.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TOUCH_PHONE } from "../helpers/screens.js";
import { getAnswer } from "../helpers/steps.js";
import {
  checkVoicesAndFaces,
  closePage,
  getKind,
  getKinds,
  getSounds,
  openLoudPage,
  openPage,
  SHORT_SOUND_COUNT,
  waitForSound,
} from "./player.js";

const ROW_MS = 70;
// A voice goes softly into the next one in this time.
const VOICE_FADE_MS = 120;
// A voice may have no deeper dip than this between its start and its end, in dB. A pause is deeper.
const MAX_DIP = 6;
// How long the file of a voice is, with the silence that an MP3 has at its ends.
const VOICE_SECONDS = { least: 0.25, most: 0.65 };

// Joins the sounds that start together: the voices of one row of people.
function getRows(sounds) {
  const rows = [];
  for (const sound of sounds) {
    if (rows.length > 0 && sound.at - rows.at(-1)[0].at < ROW_MS) {
      rows.at(-1).push(sound);
    } else {
      rows.push([sound]);
    }
  }
  return rows;
}

test("the mouse on an answer and away: one fright with the faces, never the same file twice", async () => {
  const page = await openLoudPage();
  await checkVoicesAndFaces(page, 5);
  for (let round = 0; round < 4; round++) {
    await getAnswer(page, "top").hover();
    await page.waitForTimeout(700);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
  }
  const rows = getRows(await getSounds(page));
  assert.equal(rows.length, 4);
  for (const row of rows) {
    // Five people, each with the own voice, and together not louder than one person alone.
    assert.deepEqual(row.map(getKind), [
      "man-scared",
      "woman-scared",
      "young-scared",
      "woman-scared",
      "man-scared",
    ]);
    const power = row.reduce((sum, { loudness }) => sum + loudness ** 2, 0);
    assert.ok(power <= 1, "five people are louder than one");
  }
  for (let person = 0; person < 5; person++) {
    const heard = rows.map((row) => row[person]);
    assert.ok(heard.every(({ name }, index) => name !== heard[index - 1]?.name));
    // The same person: almost the same pitch each time, and never exactly.
    const speeds = heard.map(({ speed }) => speed);
    assert.ok(Math.max(...speeds) / Math.min(...speeds) < 1.04);
    assert.ok(new Set(speeds).size > 1);
  }
  await closePage(page);
});

test("five workers: five voices at once, each with its own pitch", async () => {
  const page = await openLoudPage({ top: { label: "5 workers", people: 5 } });
  await getAnswer(page, "top").hover();
  await waitForSound(page, "deep-scared");
  const [row] = getRows(await getSounds(page));
  assert.equal(row.length, 5);
  const speeds = row.map(({ speed }) => speed).sort((a, b) => a - b);
  assert.ok(speeds.every((speed, index) => index === 0 || speed / speeds[index - 1] > 1.005));
  await closePage(page);
});

test("each voice is one short unbroken sound: no pause and no second start in it", async () => {
  const page = await openPage({ path: "/" });
  await page.waitForFunction((count) => window.loaded.length === count, SHORT_SOUND_COUNT);
  const voices = await page.evaluate(() => {
    // How loud each 10 ms is in dB, from the 40 ms around it.
    const getLevels = (buffer) => {
      const samples = buffer.getChannelData(0);
      const step = buffer.sampleRate / 100;
      const levels = [];
      for (let middle = 0; middle < samples.length; middle += step) {
        const part = samples.slice(Math.max(0, middle - 2 * step), middle + 2 * step);
        levels.push(10 * Math.log10(part.reduce((sum, value) => sum + value ** 2, 1e-9)));
      }
      return levels;
    };
    return window.loadedBuffers
      .filter(({ name }) => name.includes("-scared-"))
      .map(({ name, buffer }) => {
        const levels = getLevels(buffer);
        const depths = levels.map(
          (level, index) =>
            Math.min(Math.max(...levels.slice(0, index + 1)), Math.max(...levels.slice(index))) -
            level,
        );
        return { name, dip: Math.max(...depths), seconds: buffer.duration };
      });
  });
  assert.equal(voices.length, 23);
  assert.deepEqual(
    voices.filter(
      ({ dip, seconds }) =>
        dip > MAX_DIP || seconds < VOICE_SECONDS.least || seconds > VOICE_SECONDS.most,
    ),
    [],
  );
  await closePage(page);
});

// Moves the pointer from this answer to the other one in the frame after the first voice starts. The page does it
// itself: a move from the test can come after the voice, which takes less than half a second.
function goOnAtFright(answer, otherAnswer) {
  (function look() {
    if (window.started.length === 0) {
      requestAnimationFrame(look);
      return;
    }
    answer.dispatchEvent(
      new PointerEvent("pointerout", { bubbles: true, relatedTarget: otherAnswer }),
    );
  })();
}

test("on to the other answer in the middle of a fright: the next one goes softly into it", async () => {
  const page = await openLoudPage({
    top: { label: "Your grandma", people: 1 },
    bottom: { label: "Your mom", people: 1 },
  });
  const otherAnswer = await getAnswer(page, "bottom").elementHandle();
  await getAnswer(page, "top").evaluate(goOnAtFright, otherAnswer);
  await getAnswer(page, "top").hover();
  await waitForSound(page, "old-scared");
  await page.waitForTimeout(700);
  const voices = await getSounds(page);
  assert.deepEqual(voices.map(getKind), ["old-scared", "woman-scared"]);
  const overlap = voices[0].end - voices[1].at;
  assert.ok(Math.abs(overlap - VOICE_FADE_MS) < 20, `they overlap ${overlap} ms`);
  await closePage(page);
});

test("the keyboard focus on each answer, and an answer with Enter", async () => {
  const page = await openLoudPage({
    top: { label: "1 baby", people: 1 },
    bottom: { label: "Your dog", people: 1 },
  });
  await getAnswer(page, "top").focus();
  await page.waitForTimeout(600);
  await page.keyboard.press("Tab");
  await page.waitForTimeout(600);
  assert.deepEqual(await getKinds(page), ["baby-scared", "dog-scared"]);
  await page.keyboard.press("Enter");
  await waitForSound(page, "hit");
  const kinds = await getKinds(page);
  assert.ok(kinds.includes("lever"));
  assert.equal(kinds.filter((kind) => kind.endsWith("-scared")).length, 2);
  await closePage(page);
});

test("a finger on an answer: one fright, and no second one at the tap", async () => {
  const page = await openLoudPage(TOUCH_PHONE);
  const devTools = await page.context().newCDPSession(page);
  const box = await getAnswer(page, "top").boundingBox();
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await devTools.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
  // Longer than the shortest time between two voices.
  await page.waitForTimeout(450);
  const getFrights = async () => (await getKinds(page)).filter((kind) => kind.endsWith("-scared"));
  assert.equal((await getFrights()).length, 5);
  await devTools.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.getByText("Your pick").waitFor();
  await page.waitForTimeout(600);
  assert.equal((await getFrights()).length, 5);
  await closePage(page);
});

test("a thing has no voice", async () => {
  const page = await openLoudPage({ bottom: { label: "Bag of money", people: 1 } });
  await getAnswer(page, "bottom").hover();
  await page.waitForTimeout(600);
  assert.deepEqual(await getSounds(page), []);
  await closePage(page);
});
