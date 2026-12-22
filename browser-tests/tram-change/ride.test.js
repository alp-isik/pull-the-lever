// The ride: after a press on its button the player runs to it, gets in, waves, and comes back with the tram of
// the next city (client/src/components/scene/ride/).
import assert from "node:assert/strict";
import { test } from "node:test";
import { toTrack, updateDilemma, Vote } from "../../scripts/start-game.js";
import { getAnswer, holdRequests } from "../helpers/steps.js";
import {
  CITIES,
  dilemmas,
  getButton,
  getSavedTram,
  getTrams,
  openFrontPage,
  openQuestion,
  page,
  SCREENS,
  waitForStart,
  waitForStop,
  waitForTram,
} from "./player.js";

// He is not to be seen only while the door shuts, before his face comes, and while no tram is in sight.
const MAX_GONE_MS = 500;
// The picture of the player changes at the lever, but he does not jump.
const MAX_JUMP = 3;
const AWAY_TEXT = "You are on the trolley. Pick when you are back.";
const PASSENGERS = { label: "2 passengers", people: 2 };
const YOU = { label: "You", people: 1 };

// Notes in each frame where a player can be seen, in window.frames: "lever", "grass", "door" or "window". And the
// box of the one on the grass, and of the window of the scene.
async function recordRider() {
  await page.evaluate(() => {
    const isShown = (picture) => Number(getComputedStyle(picture).opacity) > 0.5;
    const findShown = (selector) => [...document.querySelectorAll(selector)].filter(isShown);
    const view = document.querySelector(".scene-window").getBoundingClientRect();
    window.frames = [];
    window.isRecording = true;
    (function look() {
      const onGrass = findShown(".scene-rider .scene-ride-picture");
      const places = [
        ...findShown(".scene-round .scene-player-frame").map(() => "lever"),
        ...onGrass.map(() => "grass"),
        ...findShown(".scene-rider-inside .scene-ride-picture").map(() => "door"),
        ...findShown(".scene-rider-face .scene-ride-picture").map(() => "window"),
      ];
      const box = onGrass[0]?.getBoundingClientRect().toJSON();
      window.frames.push({ time: performance.now(), places, box, view: view.toJSON() });
      if (window.isRecording) requestAnimationFrame(look);
    })();
  });
}

function stopRecord() {
  return page.evaluate(() => {
    window.isRecording = false;
    return window.frames;
  });
}

// The places in their order, each one once.
function getStations(frames) {
  return frames
    .flatMap(({ places }) => places)
    .filter((place, index, all) => place !== all[index - 1]);
}

function isAlone(count) {
  assert.equal(count, 0, "a part of the ride is still on the page");
}

const countRiders = () => page.locator(".scene-rider, .scene-door, .scene-ride-lever").count();

test("in every city he gets in, waves from the window, and comes back to the lever", async () => {
  await openFrontPage();
  const lever = page.locator(".scene-round .scene-player-frame").first();
  const place = await lever.boundingBox();
  for (const city of [...CITIES.slice(1), CITIES[0]]) {
    await recordRider();
    await getButton().click();
    await waitForTram(city);
    await waitForStop();
    const frames = await stopRecord();
    // The player is never there twice.
    assert.ok(frames.every(({ places }) => places.length <= 1));
    const away = ["lever", "grass", "door", "window"];
    assert.deepEqual(getStations(frames), [...away, ...away.toReversed().slice(1)]);
    const gaps = frames
      .filter(({ places }) => places.length > 0)
      .map(({ time }, index, seen) => (index === 0 ? 0 : time - seen[index - 1].time));
    assert.ok(Math.max(...gaps) < MAX_GONE_MS, `he is gone for ${Math.max(...gaps)} ms`);
    isAlone(await countRiders());
    assert.deepEqual(await lever.boundingBox(), place);
    assert.equal(await lever.evaluate((frame) => getComputedStyle(frame).opacity), "1");
  }
  assert.deepEqual(page.errors, []);
});

test("a second press makes the rest go at double speed, and a double click does not", async () => {
  await openFrontPage();
  // From the start of the motion until he is back.
  const ride = async (press) => {
    await getButton().hover();
    await page.waitForTimeout(300);
    await press();
    await waitForStart();
    const start = Date.now();
    await page.waitForFunction(() => !document.querySelector(".scene-rider"));
    return Date.now() - start;
  };
  const wholeMs = await ride(() => getButton().dblclick());
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  const hurriedMs = await ride(async () => {
    await getButton().click();
    await waitForStart();
    await page.waitForTimeout(500);
    await getButton().click();
    await getButton().click();
  });
  assert.deepEqual(await getTrams(), [CITIES[2]]);
  // Half a second at the start stays as it is.
  const expectedMs = (wholeMs - 500) / 2;
  assert.ok(wholeMs > 2800, `a double click makes it ${wholeMs} ms`);
  assert.ok(Math.abs(hurriedMs - expectedMs) < 400, `${hurriedMs} ms instead of ${expectedMs} ms`);
  isAlone(await countRiders());
});

test("no answer counts while he is away, the cards say why, and a press on one makes him hurry", async () => {
  await openQuestion();
  const votesBefore = await Vote.count();
  await getButton().click();
  await waitForStart();
  await page.getByText(AWAY_TEXT).waitFor();
  for (const side of ["top", "bottom"]) {
    const card = getAnswer(page, side);
    assert.equal(await card.getAttribute("aria-disabled"), "true");
    const reason = await card.evaluate(
      (button) => document.getElementById(button.getAttribute("aria-describedby")).textContent,
    );
    assert.equal(reason, AWAY_TEXT);
  }
  await page.waitForTimeout(500);
  const getSpeed = () =>
    page.evaluate(() => document.querySelector(".scene-tram").getAnimations()[0].playbackRate);
  assert.equal(await getSpeed(), 1);
  // The click of a real mouse: the one of Playwright waits until a button is enabled.
  const box = await getAnswer(page, "top").boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(
    () => document.querySelector(".scene-tram").getAnimations()[0].playbackRate === 2,
  );
  await getAnswer(page, "bottom").press("Enter");
  await waitForTram(CITIES[1]);
  await waitForStop();
  assert.equal(await page.getByText("Your pick").count(), 0);
  assert.equal(await Vote.count(), votesBefore);

  // Back at the lever: the same card counts.
  await page.getByText("Pick a track.").waitFor();
  assert.equal(await getAnswer(page, "bottom").getAttribute("aria-disabled"), "false");
  assert.equal(await getAnswer(page, "bottom").getAttribute("aria-describedby"), null);
  await getAnswer(page, "bottom").press("Enter");
  await page.getByText("Your pick").waitFor();
  await page.getByRole("button", { name: "Next dilemma" }).waitFor();
  assert.equal(await Vote.count(), votesBefore + 1);
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  assert.deepEqual(page.errors, []);
});

for (const waitMs of [0, 8, 20, 40, 80]) {
  test(`an answer ${waitMs} ms after the press on the button: a vote or a ride, never both`, async () => {
    await openQuestion();
    await getButton().hover();
    await page.waitForTimeout(400);
    await page.evaluate((waitMs) => {
      document.querySelector('[title="Ride to the next city"]').click();
      const answer = [...document.querySelectorAll("main button")].find((button) =>
        button.textContent.includes("Leave it"),
      );
      setTimeout(() => answer.click(), waitMs);
    }, waitMs);
    await page.waitForTimeout(600);
    const hasVoted = (await page.getByText("Your pick").count()) === 1;
    const isGone = (await countRiders()) > 0;
    assert.notEqual(hasVoted, isGone);
    // A vote goes with the old tram.
    assert.equal(await getSavedTram(), CITIES[hasVoted ? 0 : 1]);
    assert.deepEqual(page.errors, []);
  });
}

test("the people on the tracks look after him, and nobody is in fear while he is away", async () => {
  await openQuestion();
  const getFaces = () =>
    page
      .locator(".scene-round .scene-dolls")
      .evaluateAll((sides) => sides.map(({ dataset }) => dataset.face));
  await getButton().click();
  await waitForStart();
  assert.deepEqual(await getFaces(), ["looking", "looking"]);
  await getAnswer(page, "top").hover();
  await page.waitForTimeout(200);
  assert.deepEqual(await getFaces(), ["looking", "looking"]);
  // The mouse is still on the answer when he comes back.
  await waitForTram(CITIES[1]);
  await waitForStop();
  await page.waitForFunction(
    () =>
      document.querySelector('.scene-round .scene-dolls[data-side="top"]').dataset.face ===
      "scared",
  );
});

test("he sits behind the passengers, at a window of his own", async () => {
  await updateDilemma(dilemmas[0].id, "First?", toTrack(YOU), toTrack(PASSENGERS));
  await openQuestion();
  await getButton().click();
  await page.waitForFunction(
    () => {
      const face = document.querySelector('[data-picture="smile"]');
      return face && getComputedStyle(face).opacity === "1";
    },
    undefined,
    { polling: "raf" },
  );
  const lefts = await page.evaluate(() => {
    const getLeft = (element) => element.getBoundingClientRect().left;
    const passengers = document.querySelectorAll(
      '.scene-tram-view[data-view="0"] .scene-dolls [data-face="calm"]',
    );
    return {
      passengers: [...passengers].map(getLeft),
      rider: getLeft(document.querySelector('[data-picture="smile"]')),
    };
  });
  assert.equal(lefts.passengers.length, 2);
  assert.ok(lefts.passengers.every((left) => left > lefts.rider + 10));
});

test("an error from before the ride is gone after it, and no screen reader hears it again", async () => {
  await openQuestion();
  await page.route("**/votes", (route) => route.abort());
  await getAnswer(page, "top").click();
  const error = page.locator("main").getByText("Could not reach the server.");
  await error.waitFor();
  const alert = page.locator("#alert-announcer");
  await alert.getByText("Could not reach the server.").waitFor({ state: "attached" });
  await getButton().click();
  await waitForStart();
  // It is no longer read out from here on.
  await alert.evaluate((region) => {
    window.alerts = [];
    region.textContent = "";
    const note = () => window.alerts.push(region.textContent);
    new MutationObserver(note).observe(region, { childList: true });
  });
  await page.getByText("Pick a track.").waitFor();
  await page.waitForTimeout(300);
  assert.equal(await error.count(), 0);
  const alerts = await page.evaluate(() => window.alerts);
  assert.ok(
    alerts.every((text) => text === ""),
    alerts.join(),
  );
});

test("the player on the track stays there: the tram changes without him", async () => {
  await updateDilemma(dilemmas[0].id, "First?", toTrack(PASSENGERS), toTrack(YOU));
  await openQuestion();
  await recordRider();
  await getButton().click();
  await waitForStart();
  await page.getByText("The next trolley is on its way.").waitFor();
  assert.equal(await getAnswer(page, "top").getAttribute("aria-disabled"), "true");
  await waitForTram(CITIES[1]);
  await waitForStop();
  assert.deepEqual(getStations(await stopRecord()), ["lever"]);
  await page.getByText("Pick a track.").waitFor();
});

test("with the keyboard: a press, a hurry, and the focus stays on the trolley", async () => {
  await openQuestion();
  await getButton().focus();
  await page.keyboard.press("Enter");
  await waitForStart();
  await page.waitForTimeout(500);
  await page.keyboard.press("Space");
  await waitForTram(CITIES[1]);
  await waitForStop();
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  assert.ok(await getButton().evaluate((button) => button === document.activeElement));
});

test("with less motion he never leaves the lever", async () => {
  await openQuestion({ reducedMotion: "reduce" });
  await recordRider();
  await getButton().click();
  await waitForTram(CITIES[1]);
  await page.waitForTimeout(200);
  assert.deepEqual(getStations(await stopRecord()), ["lever"]);
  isAlone(await countRiders());
  assert.equal(await getAnswer(page, "top").getAttribute("aria-disabled"), "false");
});

test("a visit loads nothing of the ride until the player comes near the tram", async () => {
  const loaded = [];
  await openFrontPage({
    prepare: () => page.on("request", (request) => loaded.push(request.url())),
  });
  await page.waitForLoadState("networkidle");
  const isOfRide = (url) => /\/(player\/)?ride\b/.test(url);
  assert.deepEqual(loaded.filter(isOfRide), []);
  await getButton().hover();
  await page.waitForFunction(() =>
    performance.getEntriesByType("resource").some(({ name }) => /hop-out/.test(name)),
  );
  assert.ok(loaded.filter(isOfRide).length > 10);
});

test("when the ride does not load, the old tram stays, and the page works", async () => {
  await openQuestion();
  await page.route(/\/ride-[^/]+\.js/, (route) => route.abort());
  await getButton().click();
  await page.waitForTimeout(500);
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(), CITIES[0]);
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: "Next dilemma" }).waitFor();
  assert.deepEqual(page.errors, []);
});

test("a new tram without the pictures of its bend: the answers wait for them", async () => {
  await openQuestion();
  // The pictures for after a hit load now, so only the new tram has some to wait for.
  await getAnswer(page, "bottom").hover();
  await page.waitForTimeout(500);
  const letGo = await holdRequests(page, /\/tram\/oslo\/view-[1-4]/);
  await getButton().click();
  await waitForTram(CITIES[1]);
  await page.waitForTimeout(2500);
  assert.equal(await getAnswer(page, "bottom").getAttribute("aria-disabled"), "true");
  letGo();
  await page.getByText("Pick a track.").waitFor();
  await getAnswer(page, "bottom").click();
  await page.getByRole("button", { name: "Next dilemma" }).waitFor();
});

for (const [when, waitMs] of [
  ["on his way to the tram", 400],
  ["in the tram", 1300],
  ["on his way back", 2700],
]) {
  test(`the player leaves the page while he is ${when}: nothing breaks, and the new tram is there`, async () => {
    await openFrontPage();
    await getButton().hover();
    await page.waitForTimeout(300);
    await getButton().click();
    await waitForStart();
    await page.waitForTimeout(waitMs);
    await page.getByRole("link", { name: "Play", exact: true }).click();
    await getButton().waitFor();
    assert.deepEqual(await getTrams(), [CITIES[1]]);
    isAlone(await countRiders());
    await page.waitForTimeout(1500);
    // The next ride works.
    await getButton().click();
    await waitForTram(CITIES[2]);
    assert.deepEqual(page.errors, []);
  });
}

for (const [viewport, path] of SCREENS.flatMap((screen) => [
  [screen, "/"],
  [screen, "/play"],
])) {
  test(`all of him is in sight on his way, ${path}, ${viewport.width} by ${viewport.height}`, async () => {
    await openFrontPage({ viewport, path });
    await getButton().waitFor();
    await recordRider();
    await getButton().click();
    await waitForTram(CITIES[1]);
    await waitForStop();
    const onGrass = (await stopRecord()).filter(({ box }) => box);
    assert.ok(onGrass.length > 20);
    for (const { box, view } of onGrass) {
      // The soft edge of the window is 4% of its width.
      assert.ok(box.left > view.left + view.width * 0.04, `${box.left} in ${view.left}`);
      assert.ok(box.right < view.right && box.top > view.top && box.bottom < view.bottom);
    }
  });
}

test("he starts and ends where the player stands: no jump at the lever", async () => {
  await openFrontPage({ viewport: { width: 1920, height: 1000 } });
  const getFeet = (selector) =>
    page.evaluate((selector) => {
      const image = document.querySelector(selector);
      const canvas = document.createElement("canvas");
      const [width, height] = [image.width.baseVal.value, image.height.baseVal.value];
      canvas.width = Math.ceil(width);
      canvas.height = Math.ceil(height);
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, width, height);
      // The hair: its left and its right edge in the upper quarter of the picture. The lever is lower.
      const { data } = context.getImageData(0, 0, canvas.width, Math.round(height / 4));
      const columns = [];
      for (let at = 3; at < data.length; at += 4) {
        if (data[at] > 128) columns.push(((at - 3) / 4) % canvas.width);
      }
      const box = image.getBoundingClientRect();
      const unit = box.width / width;
      const middle = (Math.min(...columns) + Math.max(...columns)) / 2;
      return { x: box.left / unit + middle, y: box.bottom / unit };
    }, selector);
  const atLever = await getFeet(".scene-round .scene-player-frame");
  await getButton().click();
  await waitForStart();
  await page.evaluate(() => {
    const stage = document.querySelector(".scene-stage");
    for (const animation of document.getAnimations()) {
      if (stage.contains(animation.effect.target)) animation.pause();
      if (animation.effect.target?.closest(".scene-rider")) animation.currentTime = 0;
    }
  });
  const looking = await getFeet('[data-picture="look"]');
  // His head turns to the tram, so it may be a bit more to the left.
  assert.ok(Math.abs(looking.x - atLever.x) < 2 * MAX_JUMP, `${looking.x} and ${atLever.x}`);
  assert.ok(Math.abs(looking.y - atLever.y) < MAX_JUMP, `${looking.y} and ${atLever.y}`);
});
