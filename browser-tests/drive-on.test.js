// The way from one question to the next: the tram drives at once after a vote, and then on to the next lever. Nobody
// stands at the lever or rides along.
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import {
  createDilemma,
  FIVE_PEOPLE,
  PASSENGERS,
  resetVoteLimit,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  Vote,
  waitForPictures,
  YOU,
} from "../scripts/start-game.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "./helpers/screens.js";
import { getAnswer, getNextButton, waitForArrival, waitForDrive } from "./helpers/steps.js";

const SCREENS = [
  LAPTOP,
  { width: 1920, height: 1000 },
  { width: 1280, height: 1024 },
  PHONE,
  SMALL_PHONE,
  PHONE_ON_ITS_SIDE,
];

let browser;
let origin;
let page;
let dilemmas;

before(async () => {
  ({ browser, origin } = await startGame());
  const track = toTrack(FIVE_PEOPLE);
  dilemmas = [
    await createDilemma("First?", track, track),
    await createDilemma("Second?", track, track),
    await createDilemma("Third?", track, track),
  ];
});

afterEach(async () => {
  assert.deepEqual(page.errors, []);
  await page.context().close();
  await Vote.destroy({ where: {} });
  await resetVoteLimit();
});

after(stopGame);

// A new player on the first question. lower: who is on the lower track of the first and of the second question.
async function openGame({
  viewport = LAPTOP,
  lower: [first, second] = [FIVE_PEOPLE, FIVE_PEOPLE],
  ...device
} = {}) {
  await updateDilemma(dilemmas[0].id, "First?", toTrack(FIVE_PEOPLE), toTrack(first));
  await updateDilemma(dilemmas[1].id, "Second?", toTrack(FIVE_PEOPLE), toTrack(second));
  const context = await browser.newContext({ viewport, ...device });
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.errors = [];
  page.on("pageerror", (error) => page.errors.push(error.message));
  await page.goto(`${origin}/play`);
  await getAnswer(page, "top").waitFor();
  await waitForPictures(page);
}

async function vote(side) {
  await getAnswer(page, side).click();
  await getNextButton(page).waitFor();
}

async function driveOn() {
  await getNextButton(page).click();
  await waitForArrival(page);
}

const countPlayers = () => page.locator(".scene-player").count();

for (const viewport of SCREENS) {
  for (const side of ["top", "bottom"]) {
    test(`a lever with nobody at it, now and at the next question, ${side}, ${viewport.width} by ${viewport.height}`, async () => {
      await openGame({ viewport });
      const lever = page.locator(".scene-round .scene-lever-arm");
      const place = await lever.boundingBox();
      assert.equal(await countPlayers(), 0);
      await vote(side);
      await driveOn();
      assert.equal(await countPlayers(), 0);
      const nextPlace = await lever.boundingBox();
      assert.ok(Math.hypot(nextPlace.x - place.x, nextPlace.y - place.y) < 1);
      // The end of the track of the round before is out of sight.
      const buffer = page.locator('.scene-tracks-before image[href*="buffer-stop"]').first();
      const view = await page.locator(".scene-window").boundingBox();
      const { x, width } = await buffer.boundingBox();
      assert.ok(x + width <= view.x, "the buffer stop shows");
    });
  }
}

test("the tram drives at once after “Leave it”, and after a pull when the lever is over", async () => {
  for (const [side, delay] of [
    ["top", 0],
    ["bottom", 400],
  ]) {
    await openGame();
    await getAnswer(page, side).click();
    await waitForDrive(page);
    const tramDelay = await page
      .locator(".scene-tram-move")
      .evaluate((tram) => tram.getAnimations()[0].effect.getTiming().delay);
    assert.equal(tramDelay, delay);
    if (side === "top") {
      await page.context().close();
    }
  }
});

test("the way to the next question is short, and it can be read from its start", async () => {
  await openGame();
  await vote("top");
  await getNextButton(page).click();
  await page.getByRole("heading", { name: "Second?" }).waitFor();
  const start = Date.now();
  await waitForArrival(page);
  const ms = Date.now() - start;
  assert.ok(ms > 700 && ms < 2500, `${ms} ms`);
});

test("an answer on the way counts at once, and the tram takes it when it is there", async () => {
  await openGame();
  await vote("top");
  await getNextButton(page).click();
  await page.getByRole("heading", { name: "Second?" }).waitFor();
  await getAnswer(page, "bottom").click();
  await page.getByText("Your pick").waitFor();
  assert.equal(await getNextButton(page).isVisible(), false);
  await getNextButton(page).waitFor();
  assert.equal(await Vote.count(), 2);
  assert.match(await getAnswer(page, "bottom").innerText(), /your pick/i);
});

for (const [when, options, side, playersNow, playersNext] of [
  ["the player was hit on the track", { lower: [YOU, FIVE_PEOPLE] }, "bottom", 1, 0],
  ["the player on the track was spared", { lower: [YOU, FIVE_PEOPLE] }, "top", 1, 1],
  ["the player is on the track in the next question", { lower: [FIVE_PEOPLE, YOU] }, "top", 0, 1],
  ["the tram derailed", { lower: [PASSENGERS, FIVE_PEOPLE] }, "bottom", 0, 0],
  ["there is less motion", { reducedMotion: "reduce" }, "top", 0, 0],
]) {
  test(`the game goes on when ${when}`, async () => {
    await openGame(options);
    await vote(side);
    assert.equal(await countPlayers(), playersNow);
    await driveOn();
    // One who was spared stays in the round before, on the track.
    assert.equal(await countPlayers(), playersNext);
    await vote("top");
    assert.equal(await Vote.count(), 2);
  });
}

test("the passengers look out until the tram drives on", async () => {
  await openGame({ lower: [PASSENGERS, FIVE_PEOPLE] });
  await vote("top");
  await driveOn();
  const isUp = await page
    .locator(".scene-passengers-before .scene-passenger")
    .evaluateAll((all) => all.map((one) => new DOMMatrix(getComputedStyle(one).transform).f < 1));
  assert.deepEqual(isUp, [false, false]);
});

for (const waitMs of [200, 700, 1500]) {
  test(`a turn of the phone ${waitMs} ms after "Next dilemma": the game goes on`, async () => {
    await openGame({ viewport: { width: 700, height: 900 } });
    await vote("bottom");
    await getNextButton(page).click();
    await page.waitForTimeout(waitMs);
    await page.setViewportSize({ width: 900, height: 460 });
    await vote("bottom");
    assert.equal(await Vote.count(), 2);
  });
}

test("the player leaves the page on the way: nothing breaks, and the game goes on there", async () => {
  await openGame();
  await vote("top");
  await getNextButton(page).click();
  await page.waitForTimeout(300);
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.waitForTimeout(2000);
  await page.getByRole("link", { name: /Continue/ }).click();
  await page.getByRole("heading", { name: "Second?" }).waitFor();
  await page.getByText("Pick a track.").waitFor();
});
