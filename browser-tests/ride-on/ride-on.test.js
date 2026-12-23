// The ride to the next question: after "Next dilemma" the player catches the tram and rides on with it
// (client/src/components/scene/ride/rideOnPlan.js).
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

// Votes, and waits until the ride can start.
async function vote(side) {
  await getAnswer(page, side).click();
  await getNext().waitFor();
  await page.waitForFunction(() =>
    document.querySelector('.scene-stage image[href*="/ride/hop-out"]'),
  );
}

const countRiders = () =>
  page.locator(".scene-rider, .scene-door, .scene-rider-face, .scene-ride-lever").count();
const waitForStart = () => page.waitForFunction(() => document.querySelector(".scene-rider"));
const waitForEnd = () => page.waitForFunction(() => !document.querySelector(".scene-rider"));

// Rides to the next question. Returns how long it takes, in ms. meanwhile: what the player does in the ride.
async function rideOn(meanwhile = () => {}) {
  await getNext().click();
  await waitForStart();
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

for (const viewport of SCREENS) {
  for (const side of ["top", "bottom"]) {
    test(`he catches the tram, waves, and runs to the next lever, ${side}, ${viewport.width} by ${viewport.height}`, async () => {
      await openGame({ viewport });
      await vote(side);
      await recordRider(page);
      await rideOn();
      await getAnswer(page, "top").waitFor();
      const frames = await stopRecord(page);
      // He is never there twice, and never gone for longer than the door takes.
      assert.ok(frames.every(({ places }) => places.length <= 1));
      const way = ["lever", "grass", "door", "window", "door", "grass", "lever"];
      assert.deepEqual(getStations(frames), way);
      const seen = frames.filter(({ places }) => places.length > 0);
      const gaps = seen.slice(1).map(({ time }, index) => time - seen[index].time);
      assert.ok(Math.max(...gaps) < MAX_GONE_MS, `he is gone for ${Math.max(...gaps)} ms`);
      // From the tram to the lever all of him is in the picture.
      const isInTram = ({ places }) => places[0] === "window";
      const back = frames.slice(frames.findLastIndex(isInTram)).filter(({ box }) => box);
      assert.ok(back.length > 10);
      for (const { box, view } of back) {
        assert.ok(box.left > view.left && box.right < view.right);
        assert.ok(box.top > view.top && box.bottom < view.bottom);
      }
      // On the way to the tram the camera moves too, but his shoes never go under the lower edge, where it fades out.
      const lowest = Math.max(
        ...frames.filter(({ box }) => box).map(({ box, view }) => box.bottom - view.bottom),
      );
      assert.ok(lowest < -0.015 * frames[0].view.height, `${lowest} px from the lower edge`);
      // The end of the track of the round before is out of sight.
      const buffer = page.locator('.scene-tracks-before image[href*="buffer-stop"]').first();
      const { x, width } = await buffer.boundingBox();
      assert.ok(x + width <= frames[0].view.left, "the buffer stop shows");
      assert.equal(await countRiders(), 0);
    });
  }
}

for (const side of ["top", "bottom"]) {
  test(`on a phone he is in the picture the whole way, ${side}`, async () => {
    await openGame({ viewport: PHONE });
    await vote(side);
    await recordRider(page);
    await rideOn();
    const onGrass = (await stopRecord(page)).filter(({ box }) => box);
    assert.ok(onGrass.length > 20);
    for (const { box, view } of onGrass) {
      const middle = (box.left + box.right) / 2;
      assert.ok(middle > view.left && middle < view.right, `${middle} in ${view.width}`);
    }
  });
}

test("the whole ride is about 3 seconds, and the question can be read from its start", async () => {
  await openGame();
  await vote("top");
  const ms = await rideOn(() => page.getByRole("heading", { name: "Second?" }).waitFor());
  assert.ok(ms > 2000 && ms < 3600, `${ms} ms`);
});

test("an answer in the ride counts at once, and makes him hurry", async () => {
  await openGame();
  await vote("top");
  await rideOn(async () => {
    assert.deepEqual(await getSpeeds(), [1]);
    await getAnswer(page, "bottom").click();
    await page.getByText("Your pick").waitFor();
    assert.deepEqual(await getSpeeds(), [2]);
    // The tram takes it only when he is there: nothing on the tracks is hit yet.
    assert.equal(await getNext().isVisible(), false);
  });
  await getNext().waitFor();
  assert.equal(await Vote.count(), 2);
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
  await vote("top");
  const getPictures = (selector) =>
    page.evaluate(
      (selector) => [
        ...new Set([...document.querySelectorAll(selector)].map(({ href }) => href.baseVal)),
      ],
      selector,
    );
  const before = await getPictures(".scene-stage image");
  await rideOn(async () => {
    const used = await getPictures(
      ".scene-ride-picture, .scene-ride-picture image, .scene-rider image",
    );
    assert.ok(used.length > 20);
    assert.deepEqual(
      used.filter((picture) => !before.includes(picture)),
      [],
    );
  });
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
    await page.waitForTimeout(500);
    await getNext().click();
    await page.getByRole("heading", { name: "Second?" }).waitFor();
    assert.equal(await countRiders(), 0);
    await getAnswer(page, "top").click();
    await getNext().waitFor();
    assert.equal(await Vote.count(), 2);
  });
}

test("he rides with the passengers of the next question, at a window of his own", async () => {
  await openGame({ lower: [FIVE_PEOPLE, PASSENGERS] });
  await vote("top");
  await recordRider(page);
  await rideOn();
  assert.ok((await stopRecord(page)).some(({ places }) => places[0] === "window"));
  await getAnswer(page, "bottom").click();
  await getNext().waitFor();
});

test("the passengers of the round before look out until the tram leaves", async () => {
  await openGame({ lower: [PASSENGERS, FIVE_PEOPLE] });
  await vote("top");
  await page.evaluate(() => {
    window.rides = [];
    (function look() {
      const passengers = [
        ...document.querySelectorAll(".scene-passengers-before .scene-passenger"),
      ];
      const isUp = (passenger) =>
        new DOMMatrix(getComputedStyle(passenger).transform).f < 1 &&
        Number(getComputedStyle(passenger.closest(".scene-passengers-before")).opacity) > 0.99;
      if (passengers.length > 0) {
        const { e } = new DOMMatrix(
          getComputedStyle(document.querySelector(".scene-tram-move")).transform,
        );
        window.rides.push({ tramX: e, up: passengers.filter(isUp).length });
      }
      requestAnimationFrame(look);
    })();
  });
  await rideOn();
  const rides = await page.evaluate(() => window.rides);
  const standing = rides.filter(({ tramX }) => Math.abs(tramX - rides[0].tramX) < 0.5);
  assert.ok(standing.length > 20);
  assert.ok(standing.every(({ up }) => up === PASSENGERS.people));
  assert.equal(rides.at(-1).up, 0);
});

for (const waitMs of [300, 1100, 2100]) {
  test(`a turn of the phone ${waitMs} ms after the start: he is at the lever, and the game goes on`, async () => {
    await openGame({ viewport: { width: 700, height: 900 } });
    await vote("bottom");
    await getNext().click();
    await waitForStart();
    await page.waitForTimeout(waitMs);
    await page.setViewportSize({ width: 900, height: 460 });
    await waitForEnd();
    await getAnswer(page, "bottom").click();
    await getNext().waitFor();
    assert.equal(await Vote.count(), 2);
    assert.equal(await countRiders(), 0);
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
