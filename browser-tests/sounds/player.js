// A player with the sound on, and the sounds that the page starts. Chrome is muted, and watch-sounds.js notes each
// sound. An import of this file starts the game for the tests of that file, with a database in memory.
import assert from "node:assert/strict";
import { after, before } from "node:test";
import {
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
} from "../../scripts/start-game.js";
import { getAnswer, waitForDrive } from "../helpers/steps.js";
import { watchSounds } from "./watch-sounds.js";

export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
export const MUSIC = "marty-gots-a-plan-loop";
// Every file but the music.
export const SHORT_SOUND_COUNT = 49;
// How far a sound may be from its moment in the motion: three frames at 60 fps.
export const MAX_LATE_MS = 50;
// The voices of 5 people start in this time, each one a bit after the one before.
const NEXT_VOICE_MS = 15;
// A level under this is silence.
export const SILENCE = 0.0001;
const MUSIC_LEVEL = 0.005;

export let browser;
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
export async function openPage({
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
export async function openLoudPage(options) {
  const page = await openPage(options);
  await getAnswer(page, "top").waitFor();
  await page.waitForFunction((music) => window.loaded.includes(music), MUSIC);
  await page.mouse.click(5, 400);
  await waitForSound(page, MUSIC);
  await forgetSounds(page);
  return page;
}

export async function closePage(page) {
  assert.deepEqual(page.messages, []);
  assert.deepEqual(page.errors, []);
  await page.context().close();
}

export function getNextButton(page) {
  return page.getByRole("button", { name: /Next dilemma/ });
}

export function waitForSound(page, name) {
  return page.waitForFunction(
    (name) => window.started.some((sound) => sound.name.startsWith(name)),
    name,
  );
}

export function waitForMusicLevel(page) {
  return page.waitForFunction((level) => window.getLevel() > level, MUSIC_LEVEL);
}

export function forgetSounds(page) {
  return page.evaluate(() => {
    window.started = [];
  });
}

export function getSounds(page) {
  return page.evaluate(() => window.started);
}

export function getKind({ name }) {
  return name.replace(/-\d$/, "");
}

// The kinds of the sounds so far: "hit" for hit-1, hit-2 and hit-3.
export async function getKinds(page) {
  return (await getSounds(page)).map(getKind);
}

// "man-scared" is "scared".
export function getMood(sound) {
  return getKind(sound).split("-")[1];
}

export function assertAt(sound, ms) {
  const late = Math.round(sound.at - ms);
  assert.ok(Math.abs(late) <= MAX_LATE_MS, `${sound.name} comes ${late} ms after its moment`);
}

// Votes with the mouse and waits for the end of the drive. Returns the sounds, when the tram sets
// off, and when it hits each doll, in milliseconds from the first frame of the motion.
export async function vote(page, side) {
  await getAnswer(page, side).click();
  // The tram waits until the last pictures are there.
  await waitForDrive(page);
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

// Points at "Leave it" and away. The voices start with the first face, and speak to their end.
export async function checkVoicesAndFaces(page, people) {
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
