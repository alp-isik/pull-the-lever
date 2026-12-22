// The sounds of a drive: each starts with its motion, and the music leaves the hits alone.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getAnswer } from "../helpers/steps.js";
import {
  assertAt,
  checkVoicesAndFaces,
  closePage,
  forgetSounds,
  getKind,
  getKinds,
  getMood,
  getNextButton,
  MAX_LATE_MS,
  MUSIC,
  openLoudPage,
  openPage,
  PHONE,
  vote,
  waitForSound,
} from "./player.js";

// How long a sound of a thing may be heard after its motion is over, with the same three frames.
const MAX_OVER_MS = 100 + MAX_LATE_MS;

function assertOver(sound, ms) {
  const over = Math.round(sound.end - ms);
  assert.ok(over <= MAX_OVER_MS, `${sound.name} is heard ${over} ms after its motion`);
}

function findSounds(sounds, kind) {
  return sounds.filter((sound) => getKind(sound) === kind);
}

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
