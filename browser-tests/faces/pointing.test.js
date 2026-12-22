// The faces while the player points at an answer, with the mouse, the keyboard or a finger. The dolls that it hits look
// at the player in fear. When the player points away, they stay in fear until their “phew”, breathe out with it, and
// are calm again, but not while the mouse still sweeps over the answers. The hands of the passengers go up and down
// in steps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS } from "../../scripts/start-game.js";
import {
  ALL_CHANGED_MS,
  assertRowChange,
  CALM,
  getFaces,
  getFacesAt,
  openPlayPage,
  PASSENGERS,
  recordPictures,
  voteAndFindHit,
  waitForFaces,
  waitForFrame,
} from "./dolls.js";

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
// Its page is taller than the screen, so a finger can scroll it.
const SMALL_PHONE = { viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true };
// The pictures of an untied doll while its hands go up, in order.
const HANDS_UP = ["calm", "quarter", "half", "threequarter", "scared"];
// After the mouse leaves the answers, the dolls stay in fear until their "phew": this long after the leave,
// or later, up to half a second after their fright (sceneSounds.js).
const SETTLE_MS = 300;
const HEARD_FEAR_MS = 500;

// After a leave: waits until the "phew" has come and gone, and the faces are still.
async function waitForRelief(page) {
  await page.waitForTimeout(HEARD_FEAR_MS + 50);
  await waitForFaces(page);
}

for (const reducedMotion of ["no-preference", "reduce"]) {
  for (const side of ["top", "bottom"]) {
    test(`the mouse on the ${side} answer, motion: ${reducedMotion}`, async () => {
      const page = await openPlayPage({ reducedMotion });
      // With reduced motion the faces change at once.
      const waitForChange = reducedMotion === "reduce" ? waitForFrame : waitForFaces;
      assert.deepEqual(await getFaces(page), CALM);
      const textBefore = await page.locator("main").ariaSnapshot();

      await page.getByRole("button", { name: ANSWERS[side] }).hover();
      await waitForChange(page);
      assert.deepEqual(await getFaces(page), { ...CALM, [side]: "scared" });
      // Nothing new for a screen reader.
      assert.equal(await page.locator("main").ariaSnapshot(), textBefore);

      await page.mouse.move(5, 5);
      await waitForRelief(page);
      assert.deepEqual(await getFaces(page), CALM);
      await page.context().close();
    });
  }
}

test("the faces of tied dolls change one after the other, with no other picture between", async () => {
  const page = await openPlayPage();
  await recordPictures(page, "top");
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  const seen = await page.evaluate(() => window.seenPictures);
  await page.context().close();
  assertRowChange(seen, "calm", "scared");
});

// The faces of a row in the order they came, each change once: ["scared", "relieved", "calm"].
function getFaceOrder(seen) {
  const faces = seen.map((dolls) => [...new Set(dolls)].join(", "));
  return faces.filter((face, index) => face !== faces[index - 1] && !face.includes(", "));
}

test("when the player points away, tied dolls stay in fear until the phew, breathe out with it, and are calm", async () => {
  const page = await openPlayPage();
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  await page.waitForTimeout(600);
  await recordPictures(page, "top");
  const leftAt = await page.evaluate(() => performance.now());
  await page.mouse.move(5, 5);
  await page.waitForTimeout(150);
  assert.equal((await getFaces(page)).top, "scared");
  const relievedAt = await page.evaluate(async () => {
    while (!window.seenPictures.at(-1).includes("relieved")) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return performance.now();
  });
  const waitMs = relievedAt - leftAt;
  assert.ok(
    waitMs >= SETTLE_MS - 20 && waitMs < SETTLE_MS + 150,
    `they breathe out ${waitMs} ms after the leave`,
  );
  await waitForFaces(page);
  const seen = await page.evaluate(() => window.seenPictures);
  await page.context().close();
  assert.deepEqual(getFaceOrder(seen), ["scared", "relieved", "calm"]);
});

test("after a quick touch, the dolls stay in fear until their phew, and then breathe out", async () => {
  const page = await openPlayPage();
  await recordPictures(page, "top");
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await page.waitForTimeout(250);
  await page.mouse.move(5, 5);
  await waitForRelief(page);
  const seen = await page.evaluate(() => window.seenPictures);
  await page.context().close();
  assert.deepEqual(getFaceOrder(seen), ["calm", "scared", "relieved", "calm"]);
});

test("while the mouse sweeps over the answers, the dolls are scared at each point, and breathe out only after it stops", async () => {
  const page = await openPlayPage();
  await recordPictures(page, "top");
  // Away for less than the settle time between the answers.
  for (const side of ["top", "bottom", "top"]) {
    await page.getByRole("button", { name: ANSWERS[side] }).hover();
    await page.waitForTimeout(700);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(150);
  }
  let seen = await page.evaluate(() => window.seenPictures);
  assert.deepEqual(getFaceOrder(seen), ["calm", "scared", "calm", "scared"]);
  // The stop.
  await waitForRelief(page);
  seen = await page.evaluate(() => window.seenPictures);
  assert.deepEqual(getFaceOrder(seen), ["calm", "scared", "calm", "scared", "relieved", "calm"]);
  await page.context().close();
});

// The recorded steps as numbers: 0 is calm and 4 is scared. A list of moments, each with the step
// of every doll.
async function getRecordedSteps(page) {
  const seen = await page.evaluate(() => window.seenPictures);
  return seen.map((dolls) => dolls.map((picture) => HANDS_UP.indexOf(picture)));
}

test("the hands of the passengers go up and down step by step, one after the other", async () => {
  const page = await openPlayPage({ bottom: { label: "5 passengers", people: 5 } });
  await recordPictures(page, "tram");
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await waitForFaces(page);
  const up = await getRecordedSteps(page);
  assert.deepEqual(up[0], [0, 0, 0, 0, 0]);
  assert.deepEqual(up.at(-1), [4, 4, 4, 4, 4]);
  // The first doll is ahead of the last one on the way, and no doll is ahead of the one before it.
  assert.ok(up.some((steps) => steps[0] - steps[4] >= 2));
  assert.ok(
    up.every((steps) => steps.every((step, index) => index === 0 || step <= steps[index - 1])),
  );

  await page.mouse.move(5, 5);
  await waitForRelief(page);
  const down = (await getRecordedSteps(page)).slice(up.length);
  assert.deepEqual(down.at(-1), [0, 0, 0, 0, 0]);
  assert.ok(down.some((steps) => steps[4] - steps[0] >= 2));
  for (const step of [1, 2, 3]) {
    assert.ok(
      up.some((steps) => steps.includes(step)),
      `no step ${step} on the way up`,
    );
    assert.ok(
      down.some((steps) => steps.includes(step)),
      `no step ${step} on the way down`,
    );
  }
  await page.context().close();
});

test("hands that are halfway up go down from there, when the player points at the other answer", async () => {
  const page = await openPlayPage({ bottom: PASSENGERS });
  await recordPictures(page, "tram");
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await page.waitForFunction(() => window.seenPictures.at(-1)[0] === "half");
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  const steps = (await getRecordedSteps(page)).map((dolls) => dolls[0]);
  const highest = Math.max(...steps);
  assert.ok(highest === 2 || highest === 3, `the first doll went up to step ${highest}`);
  assert.equal(steps.at(-1), 0);
  // Up to the highest step and down again, with no step up on the way down.
  const way = steps.filter((step, index) => step !== steps[index - 1]);
  const top = way.indexOf(highest);
  assert.ok(way.every((step, index) => index === 0 || step > way[index - 1] === index <= top));
  await page.context().close();
});

test("the keyboard focus on each answer", async () => {
  const page = await openPlayPage();
  const isFocused = (side) =>
    page
      .getByRole("button", { name: ANSWERS[side] })
      .evaluate((card) => card === document.activeElement);
  while (!(await isFocused("top"))) {
    await page.keyboard.press("Tab");
  }
  await waitForFaces(page);
  assert.deepEqual(await getFaces(page), { top: "scared", bottom: "calm" });
  await page.keyboard.press("Tab");
  assert.ok(await isFocused("bottom"));
  await waitForFaces(page);
  assert.deepEqual(await getFaces(page), { top: "calm", bottom: "scared" });
  await page.keyboard.press("Tab");
  await waitForRelief(page);
  assert.deepEqual(await getFaces(page), CALM);
  await page.context().close();
});

// Puts a finger down on an answer. Returns a function that sends the next touch events.
async function touchAnswer(page, side) {
  const devTools = await page.context().newCDPSession(page);
  const box = await page.getByRole("button", { name: ANSWERS[side] }).boundingBox();
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const send = (type, touchPoints) =>
    devTools.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [finger]);
  await waitForFaces(page);
  return { finger, send };
}

test("a finger that goes down on an answer, and then scrolls", async () => {
  const page = await openPlayPage({ device: SMALL_PHONE });
  const { finger, send } = await touchAnswer(page, "bottom");
  assert.deepEqual(await getFaces(page), { top: "calm", bottom: "scared" });
  for (let moved = 15; moved <= 90; moved += 15) {
    await send("touchMove", [{ x: finger.x, y: finger.y - moved }]);
  }
  await waitForRelief(page);
  assert.deepEqual(await getFaces(page), CALM);
  await send("touchEnd", []);
  await waitForFaces(page);
  assert.deepEqual(await getFaces(page), CALM);
  assert.equal(await page.getByText("Your pick").count(), 0);
  await page.context().close();
});

test("a tap: the dolls stay in fear from the finger to the drive", async () => {
  const page = await openPlayPage({ device: PHONE });
  const { send } = await touchAnswer(page, "bottom");
  await page.evaluate(() => {
    window.seenFaces = new Set();
    const group = document.querySelector('.scene-round .scene-dolls[data-side="bottom"]');
    (function look() {
      window.seenFaces.add(group.dataset.face);
      requestAnimationFrame(look);
    })();
  });
  await send("touchEnd", []);
  await page.getByText("Your pick").waitFor();
  await waitForFaces(page);
  assert.deepEqual(await page.evaluate(() => [...window.seenFaces]), ["scared", "watching"]);
  await page.context().close();
});

// The face of the passengers in the windows of the tram, in all its views.
function getPassengerFaces(page) {
  return page.evaluate(() => {
    const faces = [...document.querySelectorAll(".scene-tram-move .scene-picture")];
    const shown = faces.filter((image) => getComputedStyle(image).opacity > 0.01);
    return { count: shown.length, faces: [...new Set(shown.map((image) => image.dataset.face))] };
  });
}

test("the passengers in the tram are scared when the player points at the derail", async () => {
  const page = await openPlayPage({ bottom: PASSENGERS });
  // 2 passengers in each of the 4 painted views of the tram.
  assert.deepEqual(await getPassengerFaces(page), { count: 8, faces: ["calm"] });
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await waitForFaces(page);
  assert.deepEqual(await getPassengerFaces(page), { count: 8, faces: ["scared"] });
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  assert.deepEqual(await getPassengerFaces(page), { count: 8, faces: ["calm"] });
  const firstHitMs = await voteAndFindHit(page, "top");
  await getFacesAt(page, firstHitMs + ALL_CHANGED_MS);
  assert.deepEqual(await getPassengerFaces(page), { count: 8, faces: ["crying"] });
  await page.context().close();
});

// The player on the lower track: if it trembles, and if it shows with the hands down or up.
function getPlayerOnTrack(page) {
  return page.locator(".scene-round .scene-player").evaluate((player) => {
    const isShown = (part) => getComputedStyle(player.querySelector(part)).opacity > 0.01;
    const animations = player.getAnimations({ subtree: true });
    return {
      isTrembling: animations.some(({ animationName }) => animationName === "scene-tremble"),
      hasHandsDown: isShown(".scene-hands-down"),
      hasHandsUp: isShown(".scene-hands-up"),
    };
  });
}

test("the player on the track raises the hands when the player points at the pull", async () => {
  const atEase = { isTrembling: false, hasHandsDown: true, hasHandsUp: false };
  const inFear = { isTrembling: true, hasHandsDown: false, hasHandsUp: true };
  const page = await openPlayPage({ bottom: { label: "You", people: 1 } });
  assert.deepEqual(await getPlayerOnTrack(page), atEase);
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await waitForFaces(page);
  assert.deepEqual(await getPlayerOnTrack(page), inFear);
  const { shown } = await page.locator(".scene-hands-up .scene-doll-pictures").evaluate((doll) => ({
    shown: [...doll.children].filter((image) => getComputedStyle(image).opacity > 0.01).length,
  }));
  assert.equal(shown, 1);
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  assert.deepEqual(await getPlayerOnTrack(page), atEase);

  // The vote needs a hand for the lever at once.
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await waitForFaces(page);
  await voteAndFindHit(page, "bottom");
  const parts = await page.locator(".scene-round .scene-player").evaluate((player) => ({
    handsDown: getComputedStyle(player.querySelector(".scene-hands-down")).opacity,
    handsUp: player.querySelectorAll(".scene-hands-up").length,
  }));
  assert.deepEqual(parts, { handsDown: "1", handsUp: 0 });
  await page.context().close();
});
