// The same on a question: it stays as it is. What an answer does during the ride: ride.test.js.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, FIVE_PEOPLE, toTrack, updateDilemma } from "../../scripts/start-game.js";
import { getAnswer, holdRequests } from "../helpers/steps.js";
import {
  CITIES,
  dilemmas,
  getButton,
  getOffButton,
  getSavedTram,
  getTrams,
  openFrontPage,
  openQuestion,
  origin,
  page,
  waitForStop,
  waitForTram,
} from "./player.js";

const PASSENGERS = { label: "2 passengers", people: 2 };

const getAnyButton = () => page.locator('[title="Ride to the next city"]');
const getNextButton = () => page.getByRole("button", { name: /Next dilemma|See your results/ });

// Notes each frame of the scene in window.frames: the city of the tram, where the tram is, if it drives after
// a vote (isVoted), the faces of the people on each track, and if the results show.
async function recordQuestion() {
  await page.evaluate(() => {
    const find = (selector) => document.querySelector(selector);
    const getFace = (side) => find(`.scene-round .scene-dolls[data-side="${side}"]`).dataset.face;
    const frames = [];
    window.frames = frames;
    (function look() {
      const picture = find('.scene-tram-view[data-view="0"] .scene-tram-picture');
      // The scene is gone at the end screen, and another record can go on.
      if (!picture || window.frames !== frames) {
        return;
      }
      const next = [...document.querySelectorAll("main button")].at(-1);
      frames.push({
        time: performance.now(),
        city: picture.href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
        left: picture.getBoundingClientRect().left,
        isChanging: find(".scene-tram").getAnimations().length > 0,
        isVoted: [...document.querySelectorAll(".scene-round .scene-doll-knock")].some(
          (doll) => doll.getAnimations().length > 0,
        ),
        top: getFace("top"),
        bottom: getFace("bottom"),
        hasResults:
          /Next dilemma|See your/.test(next.textContent) &&
          getComputedStyle(next).visibility === "visible",
      });
      requestAnimationFrame(look);
    })();
  });
}

const getFrames = () => page.evaluate(() => window.frames);
const getFaces = (frames, side) => [...new Set(frames.map((frame) => frame[side]))];

// The tram drives after a vote: then the flight of the people that it will hit waits for its moment.
async function waitForVoteDrive() {
  await page.waitForFunction(
    () => {
      const dolls = [...document.querySelectorAll(".scene-round .scene-doll-knock")];
      const flights = dolls.flatMap((doll) => doll.getAnimations());
      return flights.length > 0 && flights.every(({ startTime }) => startTime !== null);
    },
    undefined,
    { polling: "raf" },
  );
}

test("on each question a click brings the next tram, and the question stays as it is", async () => {
  await openQuestion();
  for (const [index, question] of ["First?", "Second?"].entries()) {
    await getButton().waitFor();
    await page.mouse.move(5, 5);
    const getTexts = () => page.locator("main").innerText();
    const texts = await getTexts();
    const waitForTexts = () =>
      page.waitForFunction((texts) => document.querySelector("main").innerText === texts, texts);
    assert.match(texts, new RegExp(question.replace("?", "\\?")));
    await recordQuestion();
    // Many fast clicks are one change.
    await getButton().click({ clickCount: 5, delay: 10 });
    await waitForTram(CITIES[index + 1]);
    await waitForStop();
    const frames = await getFrames();
    // They look after the player.
    const faces = ["calm", "looking"];
    assert.deepEqual([getFaces(frames, "top"), getFaces(frames, "bottom")], [faces, faces]);
    assert.ok(frames.every(({ isVoted, hasResults }) => !isVoted && !hasResults));
    await waitForTexts();
    assert.equal(await getSavedTram(), CITIES[index + 1]);
    await page
      .getByText(`A trolley in the colors of ${["Oslo", "Lisbon"][index]}`)
      .waitFor({ state: "attached" });

    await getAnswer(page, "top").click();
    await getNextButton().waitFor();
    assert.deepEqual(await getTrams(), [CITIES[index + 1]]);
    await getNextButton().click();
  }
  await page.getByRole("button", { name: "Play again" }).waitFor();
  assert.deepEqual(page.errors, []);
});

test("the button works only while the tram waits for an answer", async () => {
  await openFrontPage();
  const letGo = await holdRequests(page, "**/scene/tracks/**");
  await page.goto(`${origin}/play`);
  await getAnswer(page, "top").waitFor();
  await page.waitForTimeout(300);
  assert.equal(await getOffButton().count(), 1, "while the pictures of the scene load");
  letGo();
  await getButton().waitFor();

  // The first vote fails, and the second one takes a while.
  let answerVote;
  await page.route("**/votes", (route) => {
    answerVote = route;
  });
  await getAnswer(page, "top").click();
  await page.getByText("Your pick").waitFor();
  assert.equal(await getOffButton().count(), 1, "while the vote is saved");
  await answerVote.abort();
  await getButton().waitFor();
  await getAnswer(page, "top").click();
  await page.getByText("Your pick").waitFor();
  await answerVote.continue();
  await getNextButton().waitFor();
  assert.equal(await getOffButton().count(), 1, "at the results");
  await getNextButton().click();
  await page.getByText("Second?").waitFor();
  assert.equal(await getOffButton().count(), 1, "while the tram drives on");
  await getButton().waitFor();

  await page.unroute("**/votes");
  // The end screen has a photo and no trolley, and the other pages have neither.
  await getAnswer(page, "top").click();
  await getNextButton().click();
  await page.getByRole("button", { name: "Play again" }).waitFor();
  assert.equal(await getAnyButton().count(), 0, "at the end");
  await page.goto(`${origin}/suggest`);
  await page.getByRole("button", { name: /^Switch to/ }).waitFor();
  assert.equal(await getAnyButton().count(), 0, "on another page");
});

test("an answer while the next tram still loads goes with the old tram", async () => {
  await openQuestion();
  const letGo = await holdRequests(page, `**/tram/${CITIES[1]}/**`);
  await getButton().click();
  await page.waitForTimeout(200);
  await recordQuestion();
  await getAnswer(page, "top").click();
  await waitForVoteDrive();
  letGo();
  await getNextButton().waitFor();
  const frames = await getFrames();
  assert.ok(frames.every(({ city, isChanging }) => city === CITIES[0] && !isChanging));
  assert.equal(await getSavedTram(), CITIES[0]);
  // The next question can change it.
  await getNextButton().click();
  await getButton().click();
  await waitForTram(CITIES[1]);
  assert.equal(await getSavedTram(), CITIES[1]);
});

test("a press on the button right after an answer does nothing", async () => {
  await openQuestion();
  const box = await getButton().boundingBox();
  await getButton().hover();
  await page.waitForTimeout(300);
  await getAnswer(page, "top").click();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await getNextButton().waitFor();
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(), CITIES[0]);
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
  await waitForStop();
  assert.equal(await countPassengers(), 2);
  await getAnswer(page, "bottom").click();
  await getNextButton().waitFor();
  const wreck = page.locator(".scene-wreck image").first();
  assert.match(await wreck.getAttribute("href"), new RegExp(`/tram/${CITIES[1]}/wreck`));
  assert.notEqual(await getSavedTram(), CITIES[1]);
});

test("with the keyboard: the button is in the header, and the answers come right after the question", async () => {
  await openQuestion();
  await getAnswer(page, "top").click();
  await getNextButton().waitFor();
  await page.keyboard.press("Enter");
  await page.getByText("Second?").waitFor();
  await getButton().waitFor();
  const getFocused = () =>
    page.evaluate(() => {
      const { ariaLabel, textContent } = document.activeElement;
      return ariaLabel ?? textContent;
    });
  assert.equal(await getFocused(), "Second?");
  await page.keyboard.press("Tab");
  assert.match(await getFocused(), ANSWERS.top);
  await getButton().focus();
  await page.keyboard.press("Enter");
  await waitForTram(CITIES[1]);
  await waitForStop();
  assert.equal(await getFocused(), "Ride to the next city");
  await page.keyboard.press("Tab");
  assert.equal(await getFocused(), "Turn the sound off");
  // The focus is still there when the button is off, and a key does nothing then.
  await getButton().focus();
  await getAnswer(page, "top").evaluate((card) => card.click());
  await getOffButton().waitFor();
  assert.equal(await getFocused(), "Ride to the next city");
  await page.keyboard.press("Enter");
  await getNextButton().waitFor();
  assert.deepEqual(await getTrams(), [CITIES[1]]);
});

test("with reduced motion a question gets the new tram at once, and its results too", async () => {
  await openQuestion({ reducedMotion: "reduce" });
  await getButton().hover();
  await page.waitForTimeout(300);
  await getButton().click();
  await waitForTram(CITIES[1]);
  const start = Date.now();
  await getAnswer(page, "top").click();
  await getNextButton().waitFor();
  const ms = Date.now() - start;
  assert.ok(ms < 700, `the results take ${ms} ms`);
});
