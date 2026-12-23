// The player rides along: after a vote he gets on the tram that waits, and gets out at the next question
// (client/src/components/scene/ride/boardPlan.js).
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
} from "../../scripts/start-game.js";
import { getStations, recordRider, stopRecord } from "../helpers/rider.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "../helpers/screens.js";
import { getAnswer, getMoods, waitForMood } from "../helpers/steps.js";

const SCREENS = [
  LAPTOP,
  { width: 1920, height: 1000 },
  { width: 1280, height: 1024 },
  PHONE,
  SMALL_PHONE,
  PHONE_ON_ITS_SIDE,
];
// He is not to be seen only while the door shuts, before his face comes.
const MAX_GONE_MS = 300;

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
  prepare = () => {},
  ...device
} = {}) {
  await updateDilemma(dilemmas[0].id, "First?", toTrack(FIVE_PEOPLE), toTrack(first));
  await updateDilemma(dilemmas[1].id, "Second?", toTrack(FIVE_PEOPLE), toTrack(second));
  const context = await browser.newContext({ viewport, ...device });
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.errors = [];
  page.on("pageerror", (error) => page.errors.push(error.message));
  await prepare();
  await page.goto(`${origin}/play`);
  await getAnswer(page, "top").waitFor();
  await waitForPictures(page);
}

const getNext = () => page.getByRole("button", { name: "Next dilemma" });

async function vote(side) {
  await getAnswer(page, side).click();
  await getNext().waitFor();
}

const countRiders = () =>
  page.locator(".scene-rider, .scene-door, .scene-rider-face, .scene-ride-lever").count();
const waitForStart = () => page.locator(".scene-rider").waitFor({ state: "attached" });
const waitForEnd = () => page.waitForFunction(() => !document.querySelector(".scene-rider"));

// Rides to the next question. Returns how long it takes, in ms. meanwhile: what the player does in the ride.
async function rideOn(meanwhile = () => {}) {
  await getNext().click();
  await page.locator(".scene-round-before").first().waitFor({ state: "attached" });
  const start = Date.now();
  await meanwhile();
  await waitForEnd();
  return Date.now() - start;
}

// How fast he moves now. A new speed counts only when the animation is ready, in one of the next frames.
const getSpeeds = () =>
  page.evaluate(async () => {
    const stage = document.querySelector(".scene-stage");
    const moves = document
      .getAnimations()
      .filter(
        ({ effect }) => stage.contains(effect.target) && effect.target.closest(".scene-rider"),
      );
    await Promise.all(moves.map(({ ready }) => ready));
    return [...new Set(moves.map(({ playbackRate }) => playbackRate))];
  });

// He is never there twice, and never gone for longer than the door takes.
function checkWay(frames, stations) {
  assert.ok(frames.every(({ places }) => places.length <= 1));
  assert.deepEqual(getStations(frames), stations);
  const isGone = ({ places }) => places.length === 0;
  frames.forEach((frame, index) => {
    if (isGone(frame) && !isGone(frames[index - 1])) {
      const isBackAt = frames.slice(index).find((later) => !isGone(later)).time;
      const goneMs = isBackAt - frame.time;
      assert.ok(goneMs < MAX_GONE_MS, `he is gone for ${goneMs} ms`);
    }
  });
}

// All of him is in the picture while he is on the grass.
function checkIsInPicture(frames) {
  const onGrass = frames.filter(({ box }) => box);
  assert.ok(onGrass.length > 10);
  for (const { box, view } of onGrass) {
    assert.ok(box.left > view.left && box.right < view.right);
    assert.ok(box.top > view.top && box.bottom < view.bottom);
  }
}

const GET_ON = ["lever", "grass", "door", "window"];
const GET_OUT = ["window", "door", "grass", "lever"];

for (const viewport of SCREENS) {
  for (const side of ["top", "bottom"]) {
    test(`he gets on the tram that waits, and gets out at the next lever, ${side}, ${viewport.width} by ${viewport.height}`, async () => {
      await openGame({ viewport });
      await recordRider(page);
      await vote(side);
      const way = await stopRecord(page);
      checkWay(way, GET_ON);
      checkIsInPicture(way);
      // The tram stands until he is in it.
      const [{ tramX: waitX }] = way;
      assert.ok(way.every(({ places, tramX }) => tramX === waitX || places[0] !== "grass"));
      assert.ok(way.at(-1).tramX > waitX);

      await recordRider(page);
      await rideOn();
      await getAnswer(page, "top").waitFor();
      const wayBack = await stopRecord(page);
      checkWay(wayBack, GET_OUT);
      checkIsInPicture(wayBack);
      // The end of the track of the round before is out of sight.
      const buffer = page.locator('.scene-tracks-before image[href*="buffer-stop"]').first();
      const { x, width } = await buffer.boundingBox();
      assert.ok(x + width <= wayBack[0].view.left, "the buffer stop shows");
      assert.equal(await countRiders(), 0);
    });
  }
}

// How long it takes from a press on "Leave it" to the results, in ms.
async function measureHit(options) {
  await openGame(options);
  await getAnswer(page, "top").hover();
  await page.waitForTimeout(1000);
  return page.evaluate(async () => {
    const [button] = [...document.querySelectorAll("main button")].filter((one) =>
      one.innerText.includes("Leave it"),
    );
    const start = performance.now();
    button.click();
    const getNext = () =>
      [...document.querySelectorAll("main button")].find((one) =>
        one.innerText.includes("Next dilemma"),
      );
    while (!getNext()?.checkVisibility({ visibilityProperty: true })) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return performance.now() - start;
  });
}

test("the hit comes at most 0.6 seconds later than without him", async () => {
  const withHim = await measureHit();
  await page.context().close();
  await Vote.destroy({ where: {} });
  const without = await measureHit({ lower: [FIVE_PEOPLE, YOU] });
  assert.ok(withHim - without > 400 && withHim - without < 700, `${withHim} and ${without} ms`);
});

test("the way to the next question is short, and it can be read from its start", async () => {
  await openGame();
  await vote("top");
  const ms = await rideOn(() => page.getByRole("heading", { name: "Second?" }).waitFor());
  assert.ok(ms > 1500 && ms < 3000, `${ms} ms`);
});

test("a rewind plays it back: out of the tram, and backwards to the lever", async () => {
  await openGame();
  await vote("bottom");
  await recordRider(page);
  await page.getByRole("button", { name: /Rewind/ }).click();
  await page.locator("main").getByText("Pick a track.", { exact: true }).waitFor();
  checkWay(await stopRecord(page), GET_OUT);
  assert.equal(await countRiders(), 0);
  await recordRider(page);
  await vote("top");
  checkWay(await stopRecord(page), GET_ON);
});

test("a vote that fails while he is on his way: he is at the lever, and the next vote counts", async () => {
  await openGame();
  await page.route("**/votes", (route) => route.fulfill({ status: 500, json: {} }));
  await getAnswer(page, "bottom").click();
  await page.getByRole("alert").waitFor();
  assert.equal(await countRiders(), 0);
  await page.unroute("**/votes");
  await recordRider(page);
  await vote("top");
  checkWay(await stopRecord(page), GET_ON);
});

test("back to the question before: he is at its lever, and gets on the tram again", async () => {
  await openGame();
  await vote("bottom");
  await rideOn();
  await page.getByRole("button", { name: "Back to dilemma 1" }).click();
  await page.getByRole("heading", { name: "First?" }).waitFor();
  assert.equal(await countRiders(), 0);
  await recordRider(page);
  await vote("top");
  checkWay(await stopRecord(page), GET_ON);
});

test("an answer in the ride counts at once, and makes him hurry", async () => {
  await openGame();
  await vote("top");
  await recordRider(page);
  await getNext().click();
  await page.getByRole("heading", { name: "Second?" }).waitFor();
  assert.deepEqual(await getSpeeds(), [1]);
  await getAnswer(page, "bottom").click();
  await page.getByText("Your pick").waitFor();
  assert.deepEqual(await getSpeeds(), [2]);
  // The tram takes it only when he is there: nothing on the tracks is hit yet.
  assert.equal(await getNext().isVisible(), false);
  await getNext().waitFor();
  assert.equal(await Vote.count(), 2);
  // He pulls the lever before he gets on again.
  checkWay(await stopRecord(page), [...GET_OUT, ...GET_ON.slice(1)]);
  assert.match(await getAnswer(page, "bottom").innerText(), /your pick/i);
});

test("any press makes him hurry, but not the second click of a double click, and not a held key", async () => {
  await openGame();
  await vote("top");
  await getNext().dblclick();
  await waitForStart();
  assert.deepEqual(await getSpeeds(), [1]);
  await page.mouse.click(300, 300);
  assert.deepEqual(await getSpeeds(), [2]);
  await waitForEnd();
  await page.getByText("Pick a track.").waitFor();

  await vote("bottom");
  await getNext().focus();
  await page.keyboard.down("Enter");
  await waitForStart();
  await page.keyboard.down("Enter");
  assert.deepEqual(await getSpeeds(), [1]);
  await page.keyboard.up("Enter");
  await page.keyboard.press("ArrowDown");
  assert.deepEqual(await getSpeeds(), [2]);
  await waitForEnd();
});

test("his first ride has all its pictures in the scene before it starts", async () => {
  await openGame();
  await getAnswer(page, "top").hover();
  await page.locator(".scene-rider-waiting").waitFor({ state: "attached" });
  const getPictures = (selector) =>
    page.evaluate(
      (selector) => [
        ...new Set([...document.querySelectorAll(selector)].map(({ href }) => href.baseVal)),
      ],
      selector,
    );
  const before = await getPictures(".scene-stage image");
  await getAnswer(page, "top").click();
  await waitForStart();
  const used = await getPictures(
    ".scene-ride-picture, .scene-ride-picture image, .scene-rider image",
  );
  assert.ok(used.length > 20);
  assert.deepEqual(
    used.filter((picture) => !before.includes(picture)),
    [],
  );
});

const blockRide = () => page.route(/\/ride-[^/]+\.js/, (route) => route.abort());

for (const [when, options, side] of [
  ["he lay on the track himself", { lower: [YOU, FIVE_PEOPLE] }, "bottom"],
  ["he stood on the track, and the tram took the other one", { lower: [YOU, FIVE_PEOPLE] }, "top"],
  ["he is on the track in the next question", { lower: [FIVE_PEOPLE, YOU] }, "top"],
  ["the tram derailed", { lower: [PASSENGERS, FIVE_PEOPLE] }, "bottom"],
  ["there is less motion", { reducedMotion: "reduce" }, "top"],
  ["it does not load", { prepare: blockRide }, "top"],
]) {
  test(`no ride when ${when}`, async () => {
    await openGame(options);
    await getAnswer(page, side).click();
    await getNext().waitFor();
    assert.equal(await countRiders(), 0);
    await getNext().click();
    await page.getByRole("heading", { name: "Second?" }).waitFor();
    assert.equal(await countRiders(), 0);
    await getAnswer(page, "top").click();
    await getNext().waitFor();
    assert.equal(await Vote.count(), 2);
  });
}

// Who shows at the windows of the tram, as the boxes of their pictures.
const getWindowBoxes = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.scene-tram-view[data-view="0"] clipPath path')].map((path) =>
      path.parentElement.parentElement.getBoundingClientRect().toJSON(),
    ),
  );

test("he has the front window, and the passengers sit behind him and look out until the tram drives on", async () => {
  await openGame({ lower: [PASSENGERS, FIVE_PEOPLE] });
  await recordRider(page);
  await vote("top");
  checkWay(await stopRecord(page), GET_ON);
  const lefts = (await getWindowBoxes()).map(({ left }) => Math.round(left));
  assert.equal(new Set(lefts).size, PASSENGERS.people + 1);
  await rideOn();
  const isUp = await page
    .locator(".scene-passengers-before .scene-passenger")
    .evaluateAll((all) => all.map((one) => new DOMMatrix(getComputedStyle(one).transform).f < 1));
  assert.deepEqual(isUp, [false, false]);
});

test("he rides to a question with passengers in the tram", async () => {
  await openGame({ lower: [FIVE_PEOPLE, PASSENGERS] });
  await vote("top");
  await recordRider(page);
  await rideOn();
  checkWay(await stopRecord(page), GET_OUT);
  await getAnswer(page, "bottom").click();
  await getNext().waitFor();
});

for (const waitMs of [200, 700, 1500]) {
  test(`a turn of the phone ${waitMs} ms after the vote: he is in the tram, and gets out at the next question`, async () => {
    await openGame({ viewport: { width: 700, height: 900 } });
    await getAnswer(page, "bottom").click();
    await waitForStart();
    await page.waitForTimeout(waitMs);
    await page.setViewportSize({ width: 900, height: 460 });
    await getNext().waitFor();
    await recordRider(page);
    await rideOn();
    checkWay(await stopRecord(page), GET_OUT);
  });
}

for (const waitMs of [300, 1100, 2100]) {
  test(`a turn of the phone ${waitMs} ms after "Next dilemma": he is at the lever, and the game goes on`, async () => {
    await openGame({ viewport: { width: 700, height: 900 } });
    await vote("bottom");
    await getNext().click();
    await waitForStart();
    await page.waitForTimeout(waitMs);
    await page.setViewportSize({ width: 900, height: 460 });
    await waitForEnd();
    assert.equal(await countRiders(), 0);
    await getAnswer(page, "bottom").click();
    await getNext().waitFor();
    assert.equal(await Vote.count(), 2);
  });
}

test("the player leaves the page in the ride: nothing breaks, and the next game starts at the lever", async () => {
  await openGame();
  await vote("top");
  await getNext().click();
  await waitForStart();
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.waitForTimeout(3000);
  assert.equal(await countRiders(), 0);
  await page.getByRole("link", { name: /Continue/ }).click();
  await page.getByRole("heading", { name: "Second?" }).waitFor();
  assert.equal(await countRiders(), 0);
  await page.getByText("Pick a track.").waitFor();
});

test("a rewind after a ride goes back to the lever of this question, and the next ride works", async () => {
  await openGame({ viewport: PHONE });
  await vote("bottom");
  await rideOn();
  const player = page.locator(".scene-round .scene-player-frame").first();
  const place = await player.boundingBox();
  await vote("top");
  await page.getByRole("button", { name: /Rewind/ }).click();
  await page.locator("main").getByText("Pick a track.", { exact: true }).waitFor();
  const back = await player.boundingBox();
  assert.ok(Math.hypot(back.x - place.x, back.y - place.y) < 1);
  await vote("bottom");
  await rideOn();
  await page.getByRole("heading", { name: "Third?" }).waitFor();
  assert.equal(await Vote.count(), 2);
});

test("the people look after him, and the scared one is scared again when he is there", async () => {
  await openGame();
  await vote("top");
  await rideOn(async () => {
    assert.deepEqual(await getMoods(page), ["looking", "looking"]);
  });
  await getAnswer(page, "top").hover();
  await waitForMood(page, "top", "scared");
});
