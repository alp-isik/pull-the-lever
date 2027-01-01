// A press on the button of the trolley: the next city and its trolley fade in, in the place of the old ones.
import assert from "node:assert/strict";
import { test } from "node:test";
import { TRAMS } from "../../client/src/components/scene/tram/trams.js";
import {
  FIVE_PEOPLE,
  PASSENGERS,
  toTrack,
  updateDilemma,
  Vote,
  waitForPictures,
} from "../../scripts/start-game.js";
import { LAPTOP, PHONE } from "../helpers/screens.js";
import { getAnswer, getNextButton, getSavedTram, holdRequests } from "../helpers/steps.js";
import {
  CITIES,
  dilemmas,
  getButton,
  getTrams,
  openFrontPage,
  openQuestion,
  page,
  waitForTram,
} from "./player.js";

// The fade, and the time until its first frame.
const MOST_MS = 1000;
const press = (count = 1) =>
  page.evaluate((count) => {
    const button = document.querySelector('[title="Change the trolley and the city"]');
    for (let presses = 0; presses < count; presses++) {
      button.click();
    }
  }, count);

// Notes each frame in window.frames: how clear each land and each trolley shows, where the trolley is, and the name.
function record() {
  return page.evaluate(() => {
    window.frames = [];
    const getClear = (selector, getCity) =>
      Object.fromEntries(
        [...document.querySelectorAll(selector)].map((part) => [
          getCity(part),
          Number(getComputedStyle(part).opacity),
        ]),
      );
    (function look() {
      const land = getClear(".scene-backdrop", (layer) =>
        getComputedStyle(layer.querySelector(".scene-tile"))
          .backgroundImage.match(/\/backdrops\/([a-z]+)/)[1]
          .replace("town", "countryside"),
      );
      const tram = getClear(
        '.scene-tram-view[data-view="0"] .scene-tram-picture',
        (picture) => picture.href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
      );
      window.frames.push({
        time: performance.now(),
        land,
        tram,
        name: document.querySelector("main p").textContent,
      });
      requestAnimationFrame(look);
    })();
  });
}

// In every frame the land and the trolley are those of the same cities, and as clear, and together they are whole.
async function getGoodFrames() {
  const frames = await page.evaluate(() => window.frames);
  for (const { land, tram } of frames) {
    assert.deepEqual(land, tram);
    const sum = Object.values(land).reduce((total, share) => total + share, 0);
    assert.ok(Math.abs(sum - 1) < 0.02, JSON.stringify(land));
  }
  return frames;
}

for (const [path, viewport] of [
  ["/", LAPTOP],
  ["/play", LAPTOP],
  ["/play", PHONE],
]) {
  test(`the next city and its trolley fade in together, ${path} at ${viewport.width} px`, async () => {
    await openFrontPage({ path, viewport });
    await getButton().hover();
    await page.waitForTimeout(300);
    await record();
    const start = await page.evaluate(() => performance.now());
    await getButton().click();
    await waitForTram(CITIES[1]);
    const frames = await getGoodFrames();
    const fade = frames.filter(({ tram }) => Object.keys(tram).length === 2);
    assert.ok(fade.length > 5, `${fade.length} frames`);
    assert.ok(fade.at(-1).time - start < MOST_MS, `it takes ${fade.at(-1).time - start} ms`);
    if (path === "/play") {
      for (const { tram, name } of frames) {
        const place = CITIES[1] in tram ? "Oslo, Norway" : "Istanbul, Turkey";
        assert.equal(name, `${place} · Dilemma 1 of 2`);
      }
    }
    // A screen reader hears it.
    await page.locator("#status-announcer").getByText("Oslo").waitFor({ state: "attached" });
    assert.deepEqual(page.errors, []);
  });
}

test("five presses show all five cities, in the order of the list", async () => {
  assert.deepEqual(TRAMS, CITIES);
  await openFrontPage();
  for (const city of [...CITIES.slice(1), CITIES[0]]) {
    await getButton().click();
    await waitForTram(city);
    assert.equal(await getSavedTram(page), city);
  }
});

test("of quick presses the last one wins", async () => {
  await openQuestion();
  await record();
  await press(3);
  await waitForTram(CITIES[3]);
  const seen = (await getGoodFrames()).flatMap(({ tram }) => Object.keys(tram));
  assert.deepEqual(new Set(seen), new Set([CITIES[0], CITIES[3]]));
  assert.equal(await getSavedTram(page), CITIES[3]);
});

test("presses in the middle of a fade: it ends, and then the last one comes", async () => {
  await openQuestion();
  await record();
  await press();
  await page.locator(".is-fading").first().waitFor();
  await press(2);
  await waitForTram(CITIES[3]);
  const seen = (await getGoodFrames()).flatMap(({ tram }) => Object.keys(tram));
  assert.ok(!seen.includes(CITIES[2]));
});

for (const waitMs of [0, 20, 80, 200, 400]) {
  test(`an answer ${waitMs} ms after the press counts, with the trolley that is there`, async () => {
    await openQuestion();
    const votesBefore = await Vote.count();
    await getButton().hover();
    await page.waitForTimeout(400);
    await page.evaluate((waitMs) => {
      document.querySelector('[title="Change the trolley and the city"]').click();
      const answer = [...document.querySelectorAll("main button")].find((button) =>
        button.textContent.includes("Leave it"),
      );
      setTimeout(() => answer.click(), waitMs);
    }, waitMs);
    await page.getByText("Your pick").waitFor();
    const tram = await getSavedTram(page);
    await getNextButton(page).waitFor();
    assert.equal(await Vote.count(), votesBefore + 1);
    assert.deepEqual(await getTrams(), [tram]);
    assert.equal(await getSavedTram(page), tram);
    assert.deepEqual(page.errors, []);
  });
}

test("an answer while the next city still loads goes with the old trolley", async () => {
  await openQuestion();
  const letGo = await holdRequests(page, `**/tram/${CITIES[1]}/**`);
  await getButton().click();
  await page.waitForTimeout(200);
  await getAnswer(page, "top").click();
  await page.getByText("Your pick").waitFor();
  letGo();
  await getNextButton(page).waitFor();
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(page), CITIES[0]);
  // The next question can change it.
  await getNextButton(page).click();
  await getButton().click();
  await waitForTram(CITIES[1]);
});

test("an answer takes the line about the next city away", async () => {
  await openQuestion();
  await page.route(`**/tram/${CITIES[1]}/**`, (route) => route.abort());
  await getButton().click();
  const failedText = page.locator("main").getByText("Couldn't load the next city.");
  await failedText.waitFor();
  await getAnswer(page, "top").click();
  await getNextButton(page).click();
  await page.getByText("Second?").waitFor();
  await getButton().waitFor();
  assert.equal(await failedText.count(), 0);
});

test("the error of a failed vote goes at a press on the button, before the next city is there", async () => {
  await openQuestion();
  await page.route("**/votes", (route) => route.abort());
  await getAnswer(page, "top").click();
  const errorText = page.locator("main").getByText(/Couldn't reach the server/);
  await errorText.waitFor();
  await getButton().waitFor();
  const letGo = await holdRequests(page, `**/tram/${CITIES[1]}/**`);
  await getButton().click();
  await errorText.waitFor({ state: "detached" });
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  await page.locator("main").getByText("Pick a track.").waitFor();
  letGo();
  await waitForTram(CITIES[1]);
});

test("the passengers sit in the new tram too, and a pull derails that one", async () => {
  await updateDilemma(dilemmas[0].id, "First?", toTrack(FIVE_PEOPLE), toTrack(PASSENGERS));
  await openQuestion();
  // The 2 passengers of the view that shows, inside the tram that carries them.
  const countPassengers = () =>
    page.evaluate(() => {
      const tram = document.querySelector('.scene-tram-view[data-view="0"]');
      const box = tram.querySelector(".scene-tram-picture").getBoundingClientRect();
      const isInside = (face) => {
        const { left, right } = face.getBoundingClientRect();
        return left > box.left && right < box.right;
      };
      return [...tram.querySelectorAll('.scene-dolls [data-face="calm"]')].filter(isInside).length;
    });
  assert.equal(await countPassengers(), 2);
  await getButton().click();
  await waitForTram(CITIES[1]);
  assert.equal(await countPassengers(), 2);
  await getAnswer(page, "bottom").click();
  await getNextButton(page).waitFor();
  const wreck = page.locator(".scene-wreck image").first();
  assert.match(await wreck.getAttribute("href"), new RegExp(`/tram/${CITIES[1]}/wreck`));
  assert.notEqual(await getSavedTram(page), CITIES[1]);
});

test("the game keeps the new trolley, also after a reload and when the player leaves in the middle", async () => {
  await openFrontPage();
  await getButton().click();
  await waitForTram(CITIES[1]);
  await page.reload();
  await waitForPictures(page);
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  await getButton().click();
  await page.locator(".is-fading").first().waitFor();
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await getAnswer(page, "top").waitFor();
  await waitForTram(CITIES[2]);
  assert.deepEqual(page.errors, []);
});

test("with the keyboard: Enter and Space, and the focus stays", async () => {
  await openQuestion();
  await getButton().focus();
  for (const [index, key] of ["Enter", "Space"].entries()) {
    await page.keyboard.press(key);
    await waitForTram(CITIES[index + 1]);
    assert.ok(await getButton().evaluate((button) => button === document.activeElement));
  }
});

test("with less motion the place changes at once", async () => {
  await openQuestion({ reducedMotion: "reduce" });
  await record();
  await getButton().click();
  await waitForTram(CITIES[1]);
  const frames = await getGoodFrames();
  assert.ok(frames.every(({ tram }) => Object.values(tram).every((share) => share % 1 === 0)));
});

test("the next tram loads only when the player comes near, and the old one stays until it is there", async () => {
  await openFrontPage();
  await page.waitForLoadState("networkidle");
  assert.deepEqual(
    new Set(page.trams.map((picture) => picture.split("/")[0])),
    new Set([CITIES[0]]),
  );
  const before = page.trams.length;
  // The picture takes a while: the old tram waits for it.
  const letGo = await holdRequests(page, "**/tram/**");
  await getButton().hover();
  await page.waitForTimeout(200);
  assert.deepEqual(
    new Set(page.trams.slice(before).map((picture) => picture.split("/")[0])),
    new Set([CITIES[1]]),
  );
  await getButton().click();
  await page.waitForTimeout(400);
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(page), CITIES[0]);
  letGo();
  await waitForTram(CITIES[1]);
});

test("a vote that ends after the player left the page does not change the trolley of the game", async () => {
  await openQuestion({
    prepare: () =>
      updateDilemma(dilemmas[0].id, "First?", toTrack(FIVE_PEOPLE), toTrack(PASSENGERS)),
  });
  const letVoteGo = await holdRequests(page, "**/votes");
  // A pull with passengers derails the trolley, and then the game takes another one.
  await getAnswer(page, "bottom").click();
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.locator(".scene-stage").waitFor();
  const saved = page.waitForResponse("**/votes");
  letVoteGo();
  await saved;
  await page.waitForTimeout(300);
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(page), CITIES[0]);
});
