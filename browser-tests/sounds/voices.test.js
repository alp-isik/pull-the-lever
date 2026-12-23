// The voices of the people while the player points at an answer: one fright with the faces, and one relief.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIVE_PEOPLE } from "../../scripts/start-game.js";
import { TOUCH_PHONE } from "../helpers/screens.js";
import { getAnswer } from "../helpers/steps.js";
import {
  checkVoicesAndFaces,
  closePage,
  forgetSounds,
  getKind,
  getKinds,
  getMood,
  getSounds,
  MAX_LATE_MS,
  openLoudPage,
  openPage,
  SHORT_SOUND_COUNT,
  waitForSound,
} from "./player.js";

// The shortest time between two voices of fear.
const FEAR_GAP_MS = 200;
// The "phew" comes this long after the mouse leaves the answers and touches none of them, and at least
// half a second after the fright (sceneSounds.js).
const SETTLE_MS = 300;
const HEARD_FEAR_MS = 500;
const ROW_MS = 70;
// A voice goes softly into the next one in this time.
const VOICE_FADE_MS = 120;
// A voice may have no deeper dip than this between its start and its end, in dB. A pause is deeper.
const MAX_DIP = 6;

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

test("the mouse on an answer and away: fear, then relief, never the same file twice", async () => {
  const page = await openLoudPage();
  // Away long enough for the "phew".
  for (let round = 0; round < 4; round++) {
    await getAnswer(page, "top").hover();
    await page.waitForTimeout(700);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1100);
  }
  const rows = getRows(await getSounds(page));
  const oneRound = ["scared", "relieved"];
  const moods = rows.map(([first]) => getMood(first));
  assert.deepEqual(moods, [...oneRound, ...oneRound, ...oneRound, ...oneRound]);
  for (const row of rows) {
    // Five people, each with the own voice, and together not louder than one person alone.
    assert.deepEqual(
      row.map((sound) => getKind(sound).split("-")[0]),
      ["man", "woman", "young", "woman", "man"],
    );
    assert.ok(row.every((sound) => getMood(sound) === getMood(row[0])));
    const power = row.reduce((sum, { loudness }) => sum + loudness ** 2, 0);
    assert.ok(power <= 1, "five people are louder than one");
  }
  for (const mood of oneRound) {
    for (let person = 0; person < 5; person++) {
      const heard = rows.filter(([first]) => getMood(first) === mood).map((row) => row[person]);
      assert.ok(heard.every(({ name }, index) => name !== heard[index - 1]?.name));
      // The same person: almost the same pitch each time, and never exactly.
      const speeds = heard.map(({ speed }) => speed);
      assert.ok(Math.max(...speeds) / Math.min(...speeds) < 1.04);
      assert.ok(new Set(speeds).size > 1);
    }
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

// Five people, people with slow and with fast voices, and labels that fill the row with one doll.
for (const top of [
  FIVE_PEOPLE,
  { label: "Your mom", people: 1 },
  { label: "5 old women", people: 5 },
  { label: "3 babies", people: 3 },
  { label: "1 teenager", people: 1 },
]) {
  test(`${top.label}: one fright with the faces, and one relief`, async () => {
    const page = await openLoudPage({ top });
    await checkVoicesAndFaces(page, top.people);
    await closePage(page);
  });
}

// The moments when the mouth of each doll on "Leave it" closes: the last frame with a picture that has
// an open mouth. Only the calm one is closed.
function watchMouths() {
  const dolls = [
    ...document.querySelectorAll('.scene-round [data-side="top"] .scene-doll-pictures'),
  ];
  dolls.sort((a, b) => a.dataset.index - b.dataset.index);
  window.mouthsClosed = dolls.map(() => null);
  (function look() {
    dolls.forEach((doll, index) => {
      const isOpen = [...doll.querySelectorAll("image")].some(
        (image) => getComputedStyle(image).opacity > 0.01 && !/\/calm-/.test(image.href.baseVal),
      );
      if (isOpen) {
        window.mouthsClosed[index] = performance.now();
      }
    });
    requestAnimationFrame(look);
  })();
}

for (const label of ["5 workers", "Your dog", "1 baby", "Your boss", "Your mother", "You"]) {
  test(`${label}: the mouth is open for as long as the relief is heard`, async () => {
    const people = label.startsWith("5") ? 5 : 1;
    const page = await openLoudPage({ top: { label, people } });
    await getAnswer(page, "top").hover();
    await page.waitForTimeout(900);
    await forgetSounds(page);
    await page.evaluate(watchMouths);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1300);
    const voices = await getSounds(page);
    const closed = await page.evaluate(() => window.mouthsClosed);
    assert.equal(voices.length, people);
    voices.forEach(({ end }, index) => {
      const late = closed[index] - end;
      assert.ok(Math.abs(late) < 120, `doll ${index} closes its mouth ${late} ms after its voice`);
    });
    await closePage(page);
  });
}

test("each voice is one unbroken sound: no pause and no second start in it", async () => {
  const page = await openPage({ path: "/" });
  await page.waitForFunction((count) => window.loaded.length === count, SHORT_SOUND_COUNT);
  const dips = await page.evaluate(() => {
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
      .filter(({ name }) => /-(scared|relieved)-/.test(name))
      .map(({ name, buffer }) => {
        const levels = getLevels(buffer);
        const depths = levels.map(
          (level, index) =>
            Math.min(Math.max(...levels.slice(0, index + 1)), Math.max(...levels.slice(index))) -
            level,
        );
        return { name, dip: Math.max(...depths) };
      });
  });
  assert.equal(dips.length, 39);
  assert.deepEqual(
    dips.filter(({ dip }) => dip > MAX_DIP),
    [],
  );
  await closePage(page);
});

test("away in the middle of a fright: no relief, and the next fright goes softly into it", async () => {
  const page = await openLoudPage({
    top: { label: "Your grandma", people: 1 },
    bottom: { label: "Your mom", people: 1 },
  });
  await getAnswer(page, "top").hover();
  await waitForSound(page, "old-scared");
  await getAnswer(page, "bottom").hover();
  await page.waitForTimeout(700);
  const voices = await getSounds(page);
  assert.deepEqual(voices.map(getMood), ["scared", "scared"]);
  const overlap = voices[0].end - voices[1].at;
  assert.ok(Math.abs(overlap - VOICE_FADE_MS) < 20, `they overlap ${overlap} ms`);
  await closePage(page);
});

test("somebody who begs until the vote gets a fright at each point, and no relief", async () => {
  const page = await openLoudPage({
    bottom: { label: "1 who begs", people: 1 },
    // The key of the question says that she begs (acts.js).
    prepare: (context) =>
      context.route("**/api/dilemmas", async (route) => {
        const response = await route.fetch();
        const [first, ...others] = await response.json();
        await route.fulfill({ response, json: [{ ...first, key: "one-begs" }, ...others] });
      }),
  });
  for (let point = 0; point < 2; point++) {
    await getAnswer(page, "bottom").hover();
    await page.waitForTimeout(700);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1000);
  }
  assert.deepEqual((await getSounds(page)).map(getMood), ["scared", "scared"]);
  await closePage(page);
});

test("a fast mouse over both answers: frights that go on, never closer than 200 ms, and a relief only after the stop", async () => {
  const page = await openLoudPage();
  const top = await getAnswer(page, "top").boundingBox();
  const bottom = await getAnswer(page, "bottom").boundingBox();
  const y = top.y + top.height / 2;
  for (const side of ["top", "bottom"]) {
    await getAnswer(page, side).evaluate((card) =>
      card.addEventListener("pointerleave", () => (window.leftAt = performance.now())),
    );
  }
  const startTime = await page.evaluate(() => performance.now());
  for (let sweep = 0; sweep < 8; sweep++) {
    await page.mouse.move(top.x - 20, y);
    await page.mouse.move(bottom.x + bottom.width + 20, y, { steps: 12 });
    await page.waitForTimeout(100);
  }
  const sweepMs = (await page.evaluate(() => performance.now())) - startTime;
  await page.waitForTimeout(800);
  const sounds = await getSounds(page);
  const rows = getRows(sounds);
  const fears = rows.slice(0, -1);
  // A fright for at least every second time over both answers, also after the first ones.
  assert.ok(fears.length > 3, `${fears.length} frights in ${sweepMs} ms`);
  assert.ok(fears.flat().every((sound) => getMood(sound) === "scared"));
  // The stop: one relief soon after the mouse left the last answer, when the last fright is over.
  const [relief] = rows.at(-1);
  assert.equal(getMood(relief), "relieved");
  const leftAt = await page.evaluate(() => window.leftAt);
  const waitMs = relief.at - leftAt;
  assert.ok(
    waitMs > SETTLE_MS - MAX_LATE_MS && waitMs < HEARD_FEAR_MS + MAX_LATE_MS,
    `the relief comes ${waitMs} ms after the leave`,
  );
  assert.ok(relief.at - fears.at(-1)[0].at >= HEARD_FEAR_MS - 10);
  assert.ok(
    fears.every(
      ([{ at }], index) => index === 0 || at - fears[index - 1][0].at >= FEAR_GAP_MS - 10,
    ),
  );
  // One row of people at a time: the one before it fades out when the next one starts.
  fears.slice(0, -1).forEach((row, index) => {
    const next = fears[index + 1][0].at;
    assert.ok(row.every(({ end }) => end <= next + VOICE_FADE_MS + 10));
  });
  await closePage(page);
});

test("a slow sweep with short leaves: a fright on each answer, and a relief only after the stop", async () => {
  const page = await openLoudPage();
  const pointAndAway = async (side) => {
    await getAnswer(page, side).hover();
    await page.waitForTimeout(700);
    await page.mouse.move(5, 5);
  };
  // Away for less than the settle time between the answers.
  for (const side of ["top", "bottom", "top", "bottom"]) {
    await pointAndAway(side);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1100);
  await pointAndAway("top");
  await page.waitForTimeout(1100);
  const moods = getRows(await getSounds(page)).map(([first]) => getMood(first));
  const withRelief = ["scared", "relieved"];
  assert.deepEqual(moods, ["scared", "scared", "scared", ...withRelief, ...withRelief]);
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
  assert.ok(!kinds.some((kind) => kind.endsWith("relieved")));
  await closePage(page);
});

test("a finger on an answer: one voice of fear, and no relief at the tap", async () => {
  const page = await openLoudPage(TOUCH_PHONE);
  const devTools = await page.context().newCDPSession(page);
  const box = await getAnswer(page, "top").boundingBox();
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await devTools.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [finger] });
  // Longer than the shortest time between two voices.
  await page.waitForTimeout(450);
  const row = (await getSounds(page)).map(getMood);
  assert.deepEqual(row, Array(5).fill("scared"));
  await devTools.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.getByText("Your pick").waitFor();
  await page.waitForTimeout(600);
  const sounds = await getSounds(page);
  assert.equal(sounds.filter((sound) => getMood(sound) === "scared").length, 5);
  assert.equal(sounds.filter((sound) => getMood(sound) === "relieved").length, 0);
  await closePage(page);
});

test("a thing has no voice", async () => {
  const page = await openLoudPage({ bottom: { label: "Bag of money", people: 1 } });
  await getAnswer(page, "bottom").hover();
  await page.waitForTimeout(600);
  assert.deepEqual(await getSounds(page), []);
  await closePage(page);
});
