// The lever at the turnout before and after the vote: it leans while the player points at “Pull it”, and it goes over
// only with a click.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, FIVE_PEOPLE, Vote, YOU } from "../../scripts/start-game.js";
import { TOUCH_PHONE } from "../helpers/screens.js";
import { waitForDrive } from "../helpers/steps.js";
import { openPlayPage } from "./dolls.js";

// How far the arm turns, in degrees.
const REST = 0;
const LEAN = -12;
const OVER = -43;
// Longer than the way there or back takes, with the moment before it.
const WHOLE_WAY_MS = 450;

const getPull = (page) => page.getByRole("button", { name: ANSWERS.bottom });
const leave = (page) => page.mouse.move(5, 5);

// Notes the turn of the arm in each frame, in window.turns, and if the green lamp shows. window.getTurn: the one now.
async function recordLever(page) {
  await page.evaluate(() => {
    window.getTurn = () => {
      const arm = document.querySelector(".scene-round .scene-lever-arm");
      const { a, b } = new DOMMatrix(getComputedStyle(arm).transform);
      return Math.round((Math.atan2(b, a) * 180) / Math.PI);
    };
    window.turns = [];
    (function look() {
      window.turns.push(window.getTurn());
      requestAnimationFrame(look);
    })();
  });
}

const getTurn = (page) => page.evaluate(() => window.getTurn());
// Waits until the arm has this turn and rests there.
const waitForTurn = (page, turn) =>
  page.waitForFunction(
    (turn) => window.turns.length > 5 && window.turns.slice(-5).every((one) => one === turn),
    turn,
  );
const getTurns = (page) => page.evaluate(() => window.turns);
const isGreen = (page) =>
  page
    .locator(".scene-round .scene-lever-green")
    .evaluate((lamp) => getComputedStyle(lamp).opacity > 0.5);

async function openWithLever(options) {
  const page = await openPlayPage(options);
  await recordLever(page);
  return page;
}

test("the mouse on the card: the lever leans, and goes back", async () => {
  const votes = await Vote.count();
  const page = await openWithLever();
  await getPull(page).hover();
  await waitForTurn(page, LEAN);
  await leave(page);
  await waitForTurn(page, REST);
  // It never looks pulled.
  assert.ok(Math.min(...(await getTurns(page))) > OVER / 2);
  assert.equal(await isGreen(page), false);
  assert.equal(await Vote.count(), votes);
  await page.context().close();
});

test("the keyboard focus on the card does the same", async () => {
  const page = await openWithLever();
  await getPull(page).focus();
  await waitForTurn(page, LEAN);
  await page.getByRole("button", { name: ANSWERS.top }).focus();
  await waitForTurn(page, REST);
  await page.context().close();
});

test("the mouse on “Leave it” moves nothing, and neither does its vote", async () => {
  const page = await openWithLever();
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  await page.getByRole("button", { name: ANSWERS.top }).click();
  await page.getByRole("button", { name: "See your verdict" }).waitFor();
  assert.deepEqual([...new Set(await getTurns(page))], [REST]);
  await page.context().close();
});

test("a mouse that passes 30 times moves nothing", async () => {
  const page = await openWithLever();
  await page.evaluate(async () => {
    const card = [...document.querySelectorAll("main button")].find((button) =>
      button.textContent.includes("Pull it"),
    );
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const send = (type, relatedTarget) =>
      card.dispatchEvent(new PointerEvent(type, { bubbles: true, relatedTarget }));
    for (let count = 0; count < 30; count++) {
      send("pointerover", document.body);
      await wait(40);
      send("pointerout", document.body);
      await wait(40);
    }
  });
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.deepEqual([...new Set(await getTurns(page))], [REST]);
  await page.context().close();
});

test("a click while it leans: it swings over from there, and the lamp turns green", async () => {
  const votes = await Vote.count();
  const page = await openWithLever();
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  await page.evaluate(() => (window.turns.length = 0));
  await page.mouse.down();
  await page.mouse.up();
  await page.getByRole("button", { name: "See your verdict" }).waitFor();
  const turns = await getTurns(page);
  assert.ok(Math.max(...turns) <= LEAN, "it goes back before it goes over");
  assert.equal(turns.at(-1), OVER);
  assert.ok(await isGreen(page));
  assert.equal(await Vote.count(), votes + 1);
  await page.context().close();
});

test("after a vote that failed it goes back, and leans again", async () => {
  const page = await openWithLever();
  await page.route("**/votes", (route) => route.abort());
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  await getPull(page).click();
  await page.locator("main").getByText("Couldn't reach the server.").waitFor();
  await waitForTurn(page, LEAN);
  assert.equal(await isGreen(page), false);
  await leave(page);
  await waitForTurn(page, REST);
  await page.context().close();
});

test("a finger: it leans at the press, and a tap pulls", async () => {
  const page = await openWithLever({ device: TOUCH_PHONE });
  const cdp = await page.context().newCDPSession(page);
  const box = await getPull(page).boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await page.waitForFunction((lean) => window.getTurn() === lean, LEAN, { timeout: 1000 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await waitForDrive(page);
  await page.getByRole("button", { name: "See your verdict" }).waitFor();
  assert.equal(await getTurn(page), OVER);
  await page.context().close();
});

test("with less motion: still pictures", async () => {
  const page = await openWithLever({ reducedMotion: "reduce" });
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  await getPull(page).click();
  await page.getByRole("button", { name: "See your verdict" }).waitFor();
  const turns = [...new Set(await getTurns(page))];
  assert.deepEqual(turns, [REST, LEAN, OVER]);
  await page.context().close();
});

test("the player on the track raises the hands, and no lever stands at the turnout", async () => {
  const page = await openPlayPage({ top: FIVE_PEOPLE, bottom: YOU });
  await getPull(page).hover();
  await page.waitForTimeout(WHOLE_WAY_MS);
  assert.equal(await page.locator(".scene-lever").count(), 0);
  assert.equal(
    await page.locator(".scene-round .scene-player > [data-face]").getAttribute("data-face"),
    "scared",
  );
  await page.context().close();
});
