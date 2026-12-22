// Check the sounds of the built game in Chrome: which one starts, and when. No sound and no warning
// before the first click, the voices of the people with the mouse, the keyboard and a finger, the
// drive with one doll after the other, a leave, the derail and reduced motion, the music, the sound
// button, the volume slider, a hidden tab, and a game without its sound files. Chrome is muted, and
// the script notes each sound that the page starts (watch-sounds.js). It uses a database in memory.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
} from "../start-game.js";
import { watchSounds } from "./watch-sounds.js";

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const MUSIC = "marty-gots-a-plan-loop";
// Every file but the music.
const SHORT_SOUND_COUNT = 49;
// How far a sound may be from its moment in the motion: three frames at 60 fps.
const MAX_LATE_MS = 50;
// How long a sound of a thing may be heard after its motion is over, with the same three frames.
const MAX_OVER_MS = 100 + MAX_LATE_MS;
// The shortest time between two voices of fear.
const FEAR_GAP_MS = 200;
// The "phew" comes this long after the mouse leaves the answers and touches none of them, and at least
// half a second after the fright (sceneSounds.js).
const SETTLE_MS = 300;
const HEARD_FEAR_MS = 500;
// The voices of 5 people start in this time, each one a bit after the one before.
const NEXT_VOICE_MS = 15;
const ROW_MS = 70;
// A voice goes softly into the next one in this time.
const VOICE_FADE_MS = 120;
// A voice may have no deeper dip than this between its start and its end, in dB. A pause is deeper.
const MAX_DIP = 6;
// A level under this is silence.
const SILENCE = 0.0001;
const MUSIC_LEVEL = 0.005;
// The master gain with the slider at the top: the loudest that the game may get.
const MAX_GAIN = 0.75;

let browser;
let origin;
let dilemma;

before(async () => {
  ({ browser, origin } = await startGame(["--mute-audio"]));
  dilemma = await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
  await createDilemma("Second?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
});

after(stopGame);

// A new player on the Play page, or on another path. prepare changes the browser context before the
// page opens. page.messages: what the console of the page says.
async function openPage({
  path = "/play",
  top = FIVE_PEOPLE,
  bottom = FIVE_PEOPLE,
  prepare = () => {},
  ...device
} = {}) {
  await updateDilemma(dilemma.id, "First?", toTrack(top), toTrack(bottom));
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...device });
  await context.addInitScript(watchSounds);
  await prepare(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.messages = [];
  page.errors = [];
  page.on("console", (message) => {
    // The next tram loads before it drives in, and Chrome finds that early.
    if (!message.text().includes("was preloaded using link preload")) {
      page.messages.push(message.text());
    }
  });
  page.on("pageerror", (error) => page.errors.push(error.message));
  await page.goto(origin + path);
  return page;
}

// Opens the Play page with every sound loaded, and clicks next to everything, so the browser allows
// sound and the music starts.
async function openLoudPage(options) {
  const page = await openPage(options);
  await getAnswer(page, "top").waitFor();
  await page.waitForFunction((music) => window.loaded.includes(music), MUSIC);
  await page.mouse.click(5, 400);
  await waitForSound(page, MUSIC);
  await forgetSounds(page);
  return page;
}

async function closePage(page) {
  assert.deepEqual(page.messages, []);
  assert.deepEqual(page.errors, []);
  await page.context().close();
}

function getAnswer(page, side) {
  return page.getByRole("button", { name: ANSWERS[side] });
}

function getNextButton(page) {
  return page.getByRole("button", { name: /Next dilemma/ });
}

function waitForSound(page, name) {
  return page.waitForFunction(
    (name) => window.started.some((sound) => sound.name.startsWith(name)),
    name,
  );
}

function waitForMusicLevel(page) {
  return page.waitForFunction((level) => window.getLevel() > level, MUSIC_LEVEL);
}

function forgetSounds(page) {
  return page.evaluate(() => {
    window.started = [];
  });
}

function getSounds(page) {
  return page.evaluate(() => window.started);
}

function getKind({ name }) {
  return name.replace(/-\d$/, "");
}

// The kinds of the sounds so far: "hit" for hit-1, hit-2 and hit-3.
async function getKinds(page) {
  return (await getSounds(page)).map(getKind);
}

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

// "man-scared" is "scared".
function getMood(sound) {
  return getKind(sound).split("-")[1];
}

function assertOver(sound, ms) {
  const over = Math.round(sound.end - ms);
  assert.ok(over <= MAX_OVER_MS, `${sound.name} is heard ${over} ms after its motion`);
}

function findSounds(sounds, kind) {
  return sounds.filter((sound) => getKind(sound) === kind);
}

function assertAt(sound, ms) {
  const late = Math.round(sound.at - ms);
  assert.ok(Math.abs(late) <= MAX_LATE_MS, `${sound.name} comes ${late} ms after its moment`);
}

// Votes with the mouse and waits for the end of the drive. Returns the sounds, when the tram sets
// off, and when it hits each doll, in milliseconds from the first frame of the motion.
async function vote(page, side) {
  await getAnswer(page, side).click();
  // The tram waits until the last pictures are there.
  await page.waitForFunction(() =>
    document.getAnimations().some((a) => a.effect.target.matches(".scene-tram-move")),
  );
  const motion = await page.evaluate(async (side) => {
    const animations = document.getAnimations();
    const tram = animations.find(({ effect }) => effect.target.matches(".scene-tram-move"));
    // A hit doll starts to fly at the touch: the first motion of its outer group.
    const hitDolls = [
      ...document.querySelectorAll(`.scene-round .scene-doll-knock[data-side="${side}"]`),
    ];
    const getHitTime = (doll) =>
      Math.min(...doll.getAnimations().map(({ effect }) => effect.getTiming().delay));
    // When the animations of these parts are over.
    const getEnds = (selector) =>
      animations
        .filter(({ effect }) => effect.target.matches(selector))
        .map(({ effect }) => effect.getComputedTiming().endTime);
    await tram.ready;
    return {
      startTime: tram.startTime,
      tramStart: tram.effect.getTiming().delay,
      tramEnd: tram.effect.getComputedTiming().endTime,
      leverEnd: Math.max(...getEnds(".scene-round .scene-player-frame")),
      wreckEnd: Math.max(...getEnds(".scene-round .scene-wreck")),
      // The dead doll shows when the doll lies still.
      lyingTimes: getEnds(`.scene-round .scene-dead[data-side="${side}"]`).sort((a, b) => a - b),
      hitTimes: hitDolls.map(getHitTime).sort((a, b) => a - b),
    };
  }, side);
  await getNextButton(page).waitFor();
  await page.waitForTimeout(2500);
  const sounds = await getSounds(page);
  return {
    ...motion,
    sounds: sounds.map((sound) => ({
      ...sound,
      at: sound.at - motion.startTime,
      end: sound.end - motion.startTime,
    })),
  };
}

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

// Points at "Leave it" and away. The voices start with the first face, and speak to their end.
async function checkVoicesAndFaces(page, people) {
  const readFacesStart = () =>
    page.evaluate(async () => {
      const faces = document
        .getAnimations()
        .filter(({ effect }) =>
          effect.target.matches('.scene-round [data-side="top"] .scene-steps'),
        );
      await Promise.all(faces.map(({ ready }) => ready));
      return Math.min(
        ...faces.map(({ startTime, effect }) => startTime + effect.getTiming().delay),
      );
    });
  const checkVoices = async (mood, [shortest, longest]) => {
    // The faces of the relief come with the "phew", after the mouse settles away.
    await page.waitForFunction(
      (mood) =>
        document.querySelector(`.scene-round .scene-dolls[data-side="top"][data-face="${mood}"]`),
      mood,
    );
    const start = await readFacesStart();
    await page.waitForTimeout(1100);
    const voices = await getSounds(page);
    assert.deepEqual(voices.map(getMood), Array(people).fill(mood));
    for (const [index, voice] of voices.entries()) {
      assertAt(voice, start + index * NEXT_VOICE_MS);
      const seconds = (voice.end - voice.at) / 1000;
      assert.ok(seconds > shortest && seconds < longest, `${voice.name} takes ${seconds} s`);
    }
    await forgetSounds(page);
  };
  await forgetSounds(page);
  await getAnswer(page, "top").hover();
  await checkVoices("scared", [0.25, 0.65]);
  await page.mouse.move(5, 5);
  await checkVoices("relieved", [0.45, 0.95]);
}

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
  const page = await openLoudPage(PHONE);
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

test("a pull: the lever, the bell, the rails and a hit for each of 5 dolls", async () => {
  const page = await openLoudPage();
  const motion = await vote(page, "bottom");
  const { sounds, tramStart, tramEnd, leverEnd, hitTimes, lyingTimes } = motion;
  const [lever] = findSounds(sounds, "lever");
  // The lever starts to move in the middle of its frames, when the hand has it.
  assertAt(lever, leverEnd / 2);
  assertOver(lever, leverEnd);
  const [bell] = findSounds(sounds, "bell");
  assertAt(bell, tramStart);
  // The tram speeds up for half a second.
  assertOver(bell, tramStart + 500);
  const [rails] = findSounds(sounds, "rails-loop");
  assertAt(rails, tramStart);
  assertAt({ name: "the end of the rails", at: rails.end }, tramEnd);
  const hits = findSounds(sounds, "hit");
  assert.equal(hits.length, 5);
  hits.forEach((hit, index) => {
    assertAt(hit, hitTimes[index]);
    assertOver(hit, lyingTimes[index]);
  });
  assert.ok(hits.every(({ name }, index) => name !== hits[index - 1]?.name));
  assert.ok(sounds.every((sound) => getMood(sound) !== "relieved"));

  // The tram drives on: the rails again, with no second bell.
  await forgetSounds(page);
  await getNextButton(page).click();
  await page.waitForTimeout(600);
  assert.deepEqual(await getKinds(page), ["click", "rails-loop"]);

  // At the next turnout, the voices are still with the faces.
  await page.mouse.move(5, 5);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter(({ effect }) => effect.target.matches(".scene-tram-move"))
      .every(({ playState }) => playState === "finished"),
  );
  await checkVoicesAndFaces(page, 5);
  await closePage(page);
});

// The sound starts only after this tap. On a slow phone the lever is due before that.
for (const slowdown of [1, 6]) {
  test(`the very first tap is a pull, processor ${slowdown}x slower: the lever, the bell, the rails and the hits`, async () => {
    const page = await openPage(PHONE);
    await page.waitForFunction((music) => window.loaded.includes(music), MUSIC);
    const devTools = await page.context().newCDPSession(page);
    await devTools.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
    await getAnswer(page, "bottom").tap();
    await getNextButton(page).waitFor();
    // The button comes with the first hit.
    await page.waitForTimeout(1000);
    const kinds = (await getKinds(page)).filter((kind) => kind !== MUSIC);
    assert.deepEqual(kinds, ["lever", "bell", "rails-loop", ...Array(5).fill("hit")]);
    assert.equal(await page.evaluate(() => window.audio.state), "running");
    await closePage(page);
  });
}

test("the loudest moment stays under the limit: a fast answer over five voices", async () => {
  const page = await openLoudPage({ top: { label: "5 teenagers", people: 5 } });
  await page.evaluate(() => {
    window.loudest = 0;
    setInterval(() => {
      window.loudest = Math.max(window.loudest, window.getLevel());
    }, 10);
  });
  await getAnswer(page, "top").hover();
  await page.waitForTimeout(100);
  await vote(page, "top");
  const loudest = await page.evaluate(() => window.loudest);
  assert.ok(loudest > 0.1 && loudest < 0.95, `the loudest moment is ${loudest}`);
  await closePage(page);
});

test("a change of the tram makes no sound, and an answer in the middle of it gets one fright", async () => {
  const page = await openLoudPage();
  await page.getByRole("button", { name: "Change the trolley" }).click();
  await page.waitForFunction(
    () => document.querySelector(".scene-tram").getAnimations().length > 0,
    undefined,
    { polling: "raf" },
  );
  await page.waitForTimeout(200);
  assert.deepEqual(await getKinds(page), []);
  const { sounds } = await vote(page, "top");
  const kinds = new Set(sounds.map(getKind).map((kind) => kind.replace(/^.*-scared$/, "scared")));
  assert.deepEqual([...kinds].sort(), ["bell", "click", "hit", "rails-loop", "scared"]);
  // The bell rings with the new tram, not with the answer.
  assertAt(findSounds(sounds, "bell")[0], 0);
  assert.ok(findSounds(sounds, "click")[0].at < -500);
  await closePage(page);
});

test("a leave has no lever", async () => {
  const page = await openLoudPage({ top: { label: "1 stranger", people: 1 } });
  const { sounds, tramStart, hitTimes } = await vote(page, "top");
  assert.equal(findSounds(sounds, "lever").length, 0);
  assertAt(findSounds(sounds, "bell")[0], tramStart);
  assert.equal(findSounds(sounds, "hit").length, 1);
  assertAt(findSounds(sounds, "hit")[0], hitTimes[0]);
  await closePage(page);
});

test("the derail: one crash, and no hits", async () => {
  const page = await openLoudPage({ bottom: { label: "2 passengers", people: 2 } });
  const { sounds, hitTimes, wreckEnd } = await vote(page, "bottom");
  const crashes = findSounds(sounds, "derail");
  assert.equal(crashes.length, 1);
  // The sound starts when the tram leaves the rails, 0.42 seconds before it lands.
  const leavesRails = hitTimes[0] - 420;
  assertAt(crashes[0], leavesRails);
  assertOver(crashes[0], wreckEnd);
  assertAt(
    { name: "the end of the rails", at: findSounds(sounds, "rails-loop")[0].end },
    leavesRails,
  );
  assert.equal(findSounds(sounds, "hit").length, 0);
  await closePage(page);
});

test("with reduced motion there is no drive: no bell and no rails", async () => {
  const page = await openLoudPage({
    reducedMotion: "reduce",
    bottom: { label: "Your mom", people: 1 },
  });
  await getAnswer(page, "bottom").hover();
  await waitForSound(page, "woman-scared");
  await getAnswer(page, "bottom").click();
  await page.waitForTimeout(1000);
  const kinds = await getKinds(page);
  assert.deepEqual(kinds.sort(), ["click", "hit", "lever", "woman-scared"]);
  await closePage(page);
});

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

// Waits until the master gain has come to what the slider says.
async function waitForGain(page, gain) {
  await page.waitForFunction((gain) => Math.abs(window.master.gain.value - gain) < 0.002, gain);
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
  const page = await openLoudPage({ ...PHONE, viewport: { width: 320, height: 568 } });
  assert.ok(await page.evaluate(() => matchMedia("(any-hover: none)").matches));
  await page.getByRole("button", { name: "Turn the sound off" }).tap();
  await waitForGain(page, 0);
  assert.equal(await getSlider(page).count(), 0);
  await page.getByRole("button", { name: "Turn the sound on" }).tap();
  await waitForGain(page, MAX_GAIN);
  await closePage(page);
});

// The music is there at the vote, gone at each hit, and back a few seconds after the last one.
for (const [name, options] of [
  ["a row of hits", {}],
  ["a derail", { bottom: { label: "2 passengers", people: 2 } }],
]) {
  test(`the music leaves ${name} alone, and comes back after it`, async () => {
    const page = await openLoudPage(options);
    await page.evaluate(() => {
      window.musicLevels = [];
      const note = () => {
        window.musicLevels.push({ at: performance.now(), level: window.musicGain.gain.value });
        requestAnimationFrame(note);
      };
      note();
    });
    const { startTime, tramStart, hitTimes } = await vote(page, "bottom");
    const levels = await page.evaluate(() => window.musicLevels);
    const getLevelAt = (ms) => levels.find(({ at }) => at >= startTime + ms).level;
    assert.equal(levels[0].level, 1);
    assert.ok(getLevelAt(tramStart + 100) < 0.3, "the music is still there at the bell");
    for (const time of [hitTimes[0], hitTimes.at(-1), hitTimes.at(-1) + 500]) {
      assert.ok(getLevelAt(time) < 0.01, `the music is heard ${time} ms after the vote`);
    }
    await page.waitForFunction(() => window.musicGain.gain.value > 0.95);
    await closePage(page);
  });
}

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
