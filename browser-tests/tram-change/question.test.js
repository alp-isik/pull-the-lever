// The same on a question: it stays as it is, and an answer in the middle of the change waits for the new tram.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, FIVE_PEOPLE, toTrack, updateDilemma, Vote } from "../../scripts/start-game.js";
import { getAnswer, holdRequests } from "../helpers/steps.js";
import {
  CITIES,
  dilemmas,
  getButton,
  getSavedTram,
  getTrams,
  openFrontPage,
  origin,
  page,
  waitForStart,
  waitForStop,
  waitForTram,
} from "./player.js";

// An answer comes this long after the click on the tram: at once, while the old one backs out, and while the
// new one rolls in.
const ANSWER_MOMENTS = [0, 400, 1300];
// The results come at the hit, give or take a few frames of a busy computer.
const MAX_LATE_MS = 200;
const PASSENGERS = { label: "2 passengers", people: 2 };

// The first question, when the tram can change.
async function openQuestion(options) {
  await openFrontPage({ ...options, path: "/play" });
  await getButton().waitFor();
}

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

// When the tram that drives now hits the first person on the picked track, as performance.now().
function getHitTime(side) {
  return page.evaluate((side) => {
    const isOnTrack = ({ effect }) =>
      effect.target.matches(`.scene-round .scene-doll-knock[data-side="${side}"]`);
    const flights = document.getAnimations().filter(isOnTrack);
    return Math.min(...flights.map((a) => a.startTime + a.effect.getTiming().delay));
  }, side);
}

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
    assert.match(texts, new RegExp(question.replace("?", "\\?")));
    await recordQuestion();
    // Many fast clicks are one change.
    await getButton().click({ clickCount: 5, delay: 10 });
    await waitForTram(CITIES[index + 1]);
    await waitForStop();
    const frames = await getFrames();
    assert.deepEqual([getFaces(frames, "top"), getFaces(frames, "bottom")], [["calm"], ["calm"]]);
    assert.ok(frames.every(({ isVoted, hasResults }) => !isVoted && !hasResults));
    assert.equal(await getTexts(), texts);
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

test("the button is there only while the tram waits for an answer", async () => {
  await openFrontPage();
  const letGo = await holdRequests(page, "**/scene/tracks/**");
  await page.goto(`${origin}/play`);
  await getAnswer(page, "top").waitFor();
  await page.waitForTimeout(300);
  assert.equal(await getButton().count(), 0, "while the pictures of the scene load");
  letGo();
  await getButton().waitFor();

  // The first vote fails, and the second one takes a while.
  let answerVote;
  await page.route("**/votes", (route) => {
    answerVote = route;
  });
  await getAnswer(page, "top").click();
  await page.getByText("Your pick").waitFor();
  assert.equal(await getButton().count(), 0, "while the vote is saved");
  await answerVote.abort();
  await getButton().waitFor();
  await getAnswer(page, "top").click();
  await page.getByText("Your pick").waitFor();
  await answerVote.continue();
  await getNextButton().waitFor();
  assert.equal(await getButton().count(), 0, "at the results");
  await getNextButton().click();
  await page.getByText("Second?").waitFor();
  assert.equal(await getButton().count(), 0, "while the tram drives on");
  await getButton().waitFor();
});

for (const waitMs of ANSWER_MOMENTS) {
  test(`an answer ${waitMs} ms after a click on the tram waits for the new one, and counts`, async () => {
    await openQuestion();
    await getButton().hover();
    await page.waitForTimeout(300);
    await recordQuestion();
    await getButton().click();
    await waitForStart();
    await page.waitForTimeout(waitMs);
    await getAnswer(page, "bottom").click();
    await page.getByText("Your pick").waitFor({ timeout: 300 });
    // The button is gone, and a click on its place does nothing.
    assert.equal(await getButton().count(), 0);
    await waitForVoteDrive();
    const hitTime = await getHitTime("bottom");
    await getNextButton().waitFor();
    const frames = await getFrames();

    const start = frames.findIndex(({ isVoted }) => isVoted);
    assert.equal(frames[start].city, CITIES[1]);
    assert.ok(frames.slice(start).every(({ isChanging }) => !isChanging));
    // The new tram sets off from the place where it stopped.
    const waitingLeft = frames[0].left;
    assert.ok(Math.abs(frames[start].left - waitingLeft) < 25, "the new tram jumps");
    const lefts = frames.filter(({ city }) => city === CITIES[1]).map(({ left }) => left);
    const stop = lefts.findIndex((left) => Math.abs(left - waitingLeft) < 25);
    assert.ok(lefts.slice(0, stop).every((left, at) => at === 0 || left >= lefts[at - 1] - 2));

    // The people on its track stay in fear until it comes. Nobody else moves a face before the hit.
    const pointed = frames.findIndex(({ bottom }) => bottom !== "calm");
    assert.deepEqual(getFaces(frames.slice(pointed), "bottom"), ["scared", "watching"]);
    assert.deepEqual(getFaces(frames, "top"), ["calm"]);
    const lateMs = Math.round(frames.find(({ hasResults }) => hasResults).time - hitTime);
    assert.ok(Math.abs(lateMs) < MAX_LATE_MS, `the results come ${lateMs} ms after the hit`);

    const cookies = await page.context().cookies();
    assert.equal(cookies.length, 1);
    const votes = await Vote.findAll({ order: [["id", "DESC"]], limit: 1 });
    const pulled = dilemmas[0].Options.find(({ position }) => position === 1);
    assert.equal(votes[0].optionId, pulled.id);
    assert.deepEqual(page.errors, []);
  });
}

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

test("a new tram without the pictures of its bend waits for them after an answer", async () => {
  await openQuestion();
  // The pictures for after a hit load now, so only the new tram has some to wait for.
  await getAnswer(page, "bottom").hover();
  await page.waitForTimeout(500);
  const letGo = await holdRequests(page, /\/tram\/oslo\/view-[1-4]/);
  await getButton().click();
  await waitForTram(CITIES[1]);
  await recordQuestion();
  await getAnswer(page, "bottom").click();
  await waitForStop();
  await page.waitForTimeout(700);
  const waiting = await getFrames();
  assert.ok(waiting.every(({ isVoted }) => !isVoted));
  letGo();
  await waitForVoteDrive();
  const hitTime = await getHitTime("bottom");
  await getNextButton().waitFor();
  const lateMs = Math.round((await getFrames()).find((f) => f.hasResults).time - hitTime);
  assert.ok(Math.abs(lateMs) < MAX_LATE_MS, `the results come ${lateMs} ms after the hit`);
});

test("a click on the tram right after an answer does nothing", async () => {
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

test("a vote that fails while the tram changes: the new tram comes, and the player can pick again", async () => {
  await openQuestion();
  await page.route("**/votes", (route) => route.abort());
  await getButton().click();
  await waitForStart();
  await getAnswer(page, "top").click();
  await page.getByRole("alert").or(page.getByText("Pick a track again")).first().waitFor({
    state: "attached",
  });
  await waitForTram(CITIES[1]);
  await waitForStop();
  await page.unroute("**/votes");
  await getAnswer(page, "top").click();
  await getNextButton().waitFor();
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  assert.deepEqual(page.errors, []);
});

test("a question that is removed while the tram changes: the next one has the new tram", async () => {
  await openQuestion();
  await page.route("**/votes", (route) =>
    route.fulfill({ status: 404, json: { error: "This dilemma does not exist." } }),
  );
  await getButton().click();
  await waitForStart();
  await recordQuestion();
  await getAnswer(page, "top").click();
  await page.getByText("Second?").waitFor();
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  await page.unroute("**/votes");
  await getAnswer(page, "top").click();
  await waitForVoteDrive();
  await getNextButton().waitFor();
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  assert.deepEqual(page.errors, []);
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
  await getNextButton().waitFor();
  const wreck = page.locator(".scene-wreck image").first();
  assert.match(await wreck.getAttribute("href"), new RegExp(`/tram/${CITIES[1]}/wreck`));
  assert.notEqual(await getSavedTram(), CITIES[1]);
});

test("with the keyboard, the answers come right after the question, and the tram right before it", async () => {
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
  await page.keyboard.press("Shift+Tab");
  assert.equal(await getFocused(), "Change the trolley");
  await page.keyboard.press("Enter");
  await waitForTram(CITIES[1]);
  await waitForStop();
  assert.equal(await getFocused(), "Change the trolley");
  await page.keyboard.press("Tab");
  assert.match(await getFocused(), ANSWERS.top);
  await page.keyboard.press("Enter");
  await getNextButton().waitFor();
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
