// The hand of the player before the vote: it lies on the grip of the lever while the player points at “Pull it”, and it
// never pulls without a click.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, FIVE_PEOPLE, Vote, YOU } from "../../scripts/start-game.js";
import { TOUCH_PHONE } from "../helpers/screens.js";
import { waitForDrive } from "../helpers/steps.js";
import { openPlayPage } from "./dolls.js";

const REST = 0;
const GRIP = 3;
const PULLED = 6;
// Longer than the way there or back takes, with the moment before it.
const WHOLE_WAY_MS = 450;

const getPull = (page) => page.getByRole("button", { name: ANSWERS.bottom });
const leave = (page) => page.mouse.move(5, 5);

// The number of the frame that shows now. There is always exactly one.
async function getFrame(page) {
  const shown = await page.evaluate(() =>
    [...document.querySelectorAll(".scene-round .scene-player-frame")].flatMap((frame, index) =>
      getComputedStyle(frame).opacity > 0.5 ? [index] : [],
    ),
  );
  assert.equal(shown.length, 1);
  return shown[0];
}

// Notes each new frame that shows, in window.frames.
function recordFrames(page) {
  return page.evaluate(() => {
    window.frames = [];
    (function look() {
      const frames = [...document.querySelectorAll(".scene-round .scene-player-frame")];
      const shown = frames.findIndex((frame) => getComputedStyle(frame).opacity > 0.5);
      if (shown !== window.frames.at(-1)) window.frames.push(shown);
      requestAnimationFrame(look);
    })();
  });
}

const getFrames = (page) => page.evaluate(() => window.frames);

function assertSmallSteps(frames) {
  for (const [index, frame] of frames.slice(1).entries()) {
    assert.equal(Math.abs(frame - frames[index]), 1, `a jump in ${frames}`);
  }
}

test("the mouse on the card: he lays his hand on the grip, and takes it back", async () => {
  const votes = await Vote.count();
  const page = await openPlayPage();
  await recordFrames(page);
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.equal(await getFrame(page), GRIP);
  await page.waitForTimeout(300);
  assert.equal(await getFrame(page), GRIP);
  await leave(page);
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.deepEqual(await getFrames(page), [0, 1, 2, 3, 2, 1, 0]);
  assert.equal(await Vote.count(), votes);
  await page.context().close();
});

test("the keyboard focus on the card does the same", async () => {
  const page = await openPlayPage();
  await getPull(page).focus();
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.equal(await getFrame(page), GRIP);
  await page.getByRole("button", { name: ANSWERS.top }).focus();
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.equal(await getFrame(page), REST);
  await page.context().close();
});

test("the mouse on “Leave it” moves no hand", async () => {
  const page = await openPlayPage();
  await recordFrames(page);
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.deepEqual(await getFrames(page), [REST]);
  await page.context().close();
});

// 30 times in and out, with these times on the card and next to it.
async function sweep(page, onMs, offMs) {
  await page.evaluate(
    async ([onMs, offMs]) => {
      const card = [...document.querySelectorAll("main button")].find((button) =>
        button.textContent.includes("Pull it"),
      );
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const send = (type, relatedTarget) =>
        card.dispatchEvent(new PointerEvent(type, { bubbles: true, relatedTarget }));
      for (let count = 0; count < 30; count++) {
        send("pointerover", document.body);
        await wait(onMs);
        send("pointerout", document.body);
        await wait(offMs);
      }
    },
    [onMs, offMs],
  );
}

test("a mouse that passes 30 times moves nothing", async () => {
  const page = await openPlayPage();
  await recordFrames(page);
  await sweep(page, 40, 40);
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.deepEqual(await getFrames(page), [REST]);
  await page.context().close();
});

test("30 longer visits: the hand follows from where it is, and nothing piles up", async () => {
  const page = await openPlayPage();
  await recordFrames(page);
  await sweep(page, 170, 50);
  const count = (await getFrames(page)).length;
  assert.ok(count > 10, `only ${count} frames`);
  await page.waitForTimeout(WHOLE_WAY_MS);
  const frames = await getFrames(page);
  assertSmallSteps(frames);
  // The mouse is away: at most the way back is left.
  assert.ok(frames.length - count <= GRIP);
  assert.ok(Math.max(...frames) <= GRIP, "the lever moved");
  assert.equal(frames.at(-1), REST);
  await page.context().close();
});

test("a click with the hand on the grip: the pull goes on from there", async () => {
  const votes = await Vote.count();
  const page = await openPlayPage();
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  await recordFrames(page);
  await page.mouse.down();
  await page.mouse.up();
  await page.getByRole("button", { name: "See your verdict" }).waitFor();
  assert.deepEqual(await getFrames(page), [GRIP, 4, 5, PULLED]);
  assert.equal(await Vote.count(), votes + 1);
  await page.context().close();
});

test("after a vote that failed the lever goes back, and then the hand is free again", async () => {
  const page = await openPlayPage();
  await page.route("**/votes", (route) => route.abort());
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  await recordFrames(page);
  await getPull(page).click();
  await page.locator("main").getByText("Couldn't reach the server.").waitFor();
  await page.waitForTimeout(1200);
  assert.equal(await getFrame(page), GRIP);
  assertSmallSteps((await getFrames(page)).slice(1));
  await leave(page);
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.equal(await getFrame(page), REST);
  await page.context().close();
});

// On a busy computer the first frame of a motion comes late, and so does its end.
test("a lever that goes back late: the hand waits for it", async () => {
  const page = await openPlayPage();
  await page.route("**/votes", (route) => route.abort());
  await page.evaluate(() => {
    const { animate } = Element.prototype;
    Element.prototype.animate = function (keyframes, options) {
      const isLeverBack = options.direction === "reverse" && this.matches(".scene-player-frame");
      return animate.call(this, keyframes, isLeverBack ? { ...options, delay: 300 } : options);
    };
  });
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  await recordFrames(page);
  await getPull(page).click();
  await page.locator("main").getByText("Couldn't reach the server.").waitFor();
  await page.waitForTimeout(1500);
  assertSmallSteps((await getFrames(page)).slice(1));
  assert.equal(await getFrame(page), GRIP);
  await page.context().close();
});

test("a finger: he reaches at the press, and a tap pulls", async () => {
  const page = await openPlayPage({ device: TOUCH_PHONE });
  const cdp = await page.context().newCDPSession(page);
  const box = await getPull(page).boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.waitForFunction(
    (grip) => {
      const frames = document.querySelectorAll(".scene-round .scene-player-frame");
      return getComputedStyle(frames[grip]).opacity > 0.5;
    },
    GRIP,
    { timeout: 1000 },
  );
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await waitForDrive(page);
  await page.getByRole("button", { name: "See your verdict" }).waitFor();
  assert.equal(await getFrame(page), PULLED);
  await page.context().close();
});

test("with less motion: two still pictures", async () => {
  const page = await openPlayPage({ reducedMotion: "reduce" });
  await recordFrames(page);
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  await leave(page);
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.deepEqual(await getFrames(page), [REST, GRIP, REST]);
  await page.context().close();
});

test("while he is away nothing reaches, and when he is back the hand does", async () => {
  const page = await openPlayPage();
  await page.getByRole("button", { name: "Change the trolley and the city" }).click();
  await page.locator(".scene-rider").waitFor({ state: "attached" });
  await getPull(page).hover();
  await page.waitForTimeout(800);
  // The group of the painted player hides, with every frame in it.
  const opacity = await page
    .locator(".scene-round .scene-hands-down")
    .evaluate((group) => Number(getComputedStyle(group).opacity));
  assert.ok(opacity < 0.5);
  await page.locator(".scene-rider").waitFor({ state: "detached" });
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.equal(await getFrame(page), GRIP);
  await page.context().close();
});

test("the player on the track raises his hands, and takes no lever", async () => {
  const page = await openPlayPage({ top: FIVE_PEOPLE, bottom: YOU });
  await recordFrames(page);
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.deepEqual(await getFrames(page), [REST]);
  assert.equal(
    await page.locator(".scene-round .scene-player > [data-face]").getAttribute("data-face"),
    "scared",
  );
  await page.context().close();
});
