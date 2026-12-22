// Check the change of the waiting tram in the built game in Chrome, on the front page and on a question:
// after a click, Enter or Space it backs out to the left until it is out of sight, and the tram of the next
// city rolls in from there to the same place. On a question an answer in the middle of it waits for the new
// tram. It uses a database in memory.
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import { TRAMS } from "../../client/src/components/scene/tram/trams.js";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  Vote,
  voteLimit,
  waitForPictures,
} from "../start-game.js";

const LAPTOP = { width: 1280, height: 800 };
const SCREENS = [
  LAPTOP,
  { width: 1920, height: 1000 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
];
const CITIES = ["istanbul", "oslo", "lisbon", "melbourne", "countryside"];
// The whole change is one quick move.
const CHANGE_MS = { least: 1500, most: 2100 };
// How far the tram may come forward when it leans, before it backs out, in CSS px.
const MAX_FORWARD = 6;
// The track is empty only for a moment, between the two trams.
const MAX_UNSEEN_MS = 150;
const SMALLEST_BUTTON = 44;
// An answer comes this long after the click on the tram: at once, while the old one backs out, and while the
// new one rolls in.
const ANSWER_MOMENTS = [0, 400, 1300];
// The results come at the hit, give or take a few frames of a busy computer.
const MAX_LATE_MS = 200;
const PASSENGERS = { label: "2 passengers", people: 2 };

let browser;
let origin;
let page;
// The two questions of the game.
let dilemmas;

before(async () => {
  ({ browser, origin } = await startGame());
  dilemmas = [
    await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE)),
    await createDilemma("Second?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE)),
  ];
});

afterEach(async () => {
  await page.context().close();
  await voteLimit.resetKey("127.0.0.1");
  await updateDilemma(dilemmas[0].id, "First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
});

after(stopGame);

// The front page, or another one, for a player with the first tram of the list. page.trams: the addresses of
// the tram pictures that the page asked for. prepare: runs before the page opens.
async function openFrontPage({
  viewport = LAPTOP,
  reducedMotion,
  path = "/",
  prepare = () => {},
} = {}) {
  const context = await browser.newContext({
    viewport,
    reducedMotion,
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: "tram", value: CITIES[0] }] }],
    },
  });
  page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.trams = [];
  page.on("request", (request) => {
    const [, picture] = request.url().match(/\/tram\/([a-z]+\/[a-z]+(-\d+)?)/) ?? [];
    if (picture) {
      page.trams.push(picture);
    }
  });
  page.errors = [];
  page.on("pageerror", (error) => page.errors.push(error.message));
  await prepare();
  await page.goto(origin + path);
  await page.locator(".scene-stage").waitFor();
  await waitForPictures(page);
}

// The first question, when the tram can change.
async function openQuestion(options) {
  await openFrontPage({ ...options, path: "/play" });
  await getButton().waitFor();
}

const getButton = () => page.getByRole("button", { name: "Change the trolley" });
const getAnswer = (side) => page.getByRole("button", { name: ANSWERS[side] });
const getNextButton = () => page.getByRole("button", { name: /Next dilemma|See your results/ });
const getSavedTram = () => page.evaluate(() => localStorage.getItem("tram"));

// The cities of all trams in the scene.
function getTrams() {
  return page.evaluate(() =>
    [...document.querySelectorAll('.scene-tram-view[data-view="0"] .scene-tram-picture')].map(
      (image) => image.href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
    ),
  );
}

async function waitForTram(city) {
  await page.waitForFunction(
    (city) => {
      const images = document.querySelectorAll(
        '.scene-tram-view[data-view="0"] .scene-tram-picture',
      );
      return images.length === 1 && images[0].href.baseVal.includes(`/tram/${city}/`);
    },
    city,
    { polling: "raf" },
  );
}

async function waitForMotion(isDriving) {
  await page.waitForFunction(
    (isDriving) => document.querySelector(".scene-tram").getAnimations().length > 0 === isDriving,
    isDriving,
    { polling: "raf" },
  );
}

const waitForDrive = () => waitForMotion(true);
// For a tram that is on its way in.
const waitForStop = () => waitForMotion(false);

test("five clicks show all five trams, in the order of the list", async () => {
  assert.deepEqual(TRAMS, CITIES);
  await openFrontPage();
  for (const city of [...CITIES.slice(1), CITIES[0]]) {
    // From the click to the last frame of the drive, in the clock of the page.
    const change = page.evaluate(async () => {
      const button = document.querySelector(".scene-tram-button");
      const start = await new Promise((resolve) =>
        button.addEventListener("click", ({ timeStamp }) => resolve(timeStamp), { once: true }),
      );
      const isDriving = () => document.querySelector(".scene-tram").getAnimations().length > 0;
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      while (!isDriving()) await nextFrame();
      // Between its two ways no motion runs for a moment.
      let end = performance.now();
      while (performance.now() - end < 100) {
        if (isDriving()) end = performance.now();
        await nextFrame();
      }
      return end - start;
    });
    await getButton().click();
    const ms = Math.round(await change);
    assert.deepEqual(await getTrams(), [city]);
    assert.ok(ms > CHANGE_MS.least && ms < CHANGE_MS.most, `${city} took ${ms} ms`);
    assert.equal(await getSavedTram(), city);
  }
  assert.deepEqual(page.errors, []);
});

test("a click while a tram drives does nothing", async () => {
  await openFrontPage();
  await getButton().click();
  await waitForDrive();
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  await getButton().click();
  await getButton().dblclick();
  await waitForTram(CITIES[1]);
  await getButton().dblclick();
  await page.waitForTimeout(1500);
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  assert.equal(await getSavedTram(), CITIES[1]);
});

test("the game has the new tram, also after a reload and when it goes on", async () => {
  await openFrontPage();
  await getButton().click();
  await waitForTram(CITIES[1]);
  await waitForStop();
  await page.reload();
  await waitForPictures(page);
  assert.deepEqual(await getTrams(), [CITIES[1]]);

  await page.getByRole("link", { name: "Play" }).click();
  await page.getByRole("button", { name: ANSWERS.top }).click();
  await page.getByRole("button", { name: "Next dilemma" }).waitFor();
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  // After an answer there is no such button.
  assert.equal(await getButton().count(), 0);

  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await getButton().click();
  await waitForTram(CITIES[2]);
  await page.getByRole("link", { name: "Continue (1 of 2)" }).click();
  await page.getByRole("button", { name: ANSWERS.top }).waitFor();
  assert.deepEqual(await getTrams(), [CITIES[2]]);
});

test("with the keyboard: Enter and Space, and the focus stays", async () => {
  await openFrontPage();
  const isFocused = () => getButton().evaluate((button) => button === document.activeElement);
  for (let tabs = 0; tabs < 20 && !(await isFocused()); tabs++) {
    await page.keyboard.press("Tab");
  }
  assert.ok(await isFocused());
  const ring = await getButton().evaluate((button) => getComputedStyle(button).outlineStyle);
  assert.equal(ring, "solid");
  for (const [index, key] of ["Enter", "Space"].entries()) {
    await page.keyboard.press(key);
    await waitForTram(CITIES[index + 1]);
    await waitForStop();
    assert.ok(await isFocused());
  }
  // A screen reader hears which one came.
  await page.getByText("A trolley in the colors of Lisbon").waitFor({ state: "attached" });
});

test("with reduced motion the tram changes at once", async () => {
  await openFrontPage({ reducedMotion: "reduce" });
  await getButton().hover();
  await page.evaluate(() => {
    window.mostTrams = 0;
    window.motions = 0;
    (function look() {
      const trams = document.querySelectorAll(".scene-tram-move").length;
      window.mostTrams = Math.max(window.mostTrams, trams);
      window.motions += document
        .getAnimations()
        .filter(({ effect }) => effect.target.closest?.(".scene-stage")).length;
      requestAnimationFrame(look);
    })();
  });
  await getButton().click();
  await waitForTram(CITIES[1]);
  assert.deepEqual(await page.evaluate(() => [window.mostTrams, window.motions]), [1, 0]);
});

test("the next tram loads only when the player comes near, and none is ever empty", async () => {
  await openFrontPage();
  await page.waitForLoadState("networkidle");
  assert.deepEqual(
    new Set(page.trams.map((picture) => picture.split("/")[0])),
    new Set([CITIES[0]]),
  );
  // The picture takes a while: the old tram waits for it.
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await page.route("**/tram/**", async (route) => {
    await isFree;
    await route.continue();
  });
  await getButton().hover();
  await page.waitForTimeout(200);
  assert.deepEqual(new Set(page.trams.slice(4)), new Set([`${CITIES[1]}/view-0`]));
  await getButton().click();
  await page.waitForTimeout(400);
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(), CITIES[0]);
  letGo();
  await waitForTram(CITIES[1]);
});

test("when the picture does not load, the old tram stays, and the next press works", async () => {
  await openFrontPage();
  await page.route("**/tram/**", (route) => route.abort());
  await getButton().click();
  await page.waitForTimeout(400);
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(), CITIES[0]);
  await page.unroute("**/tram/**");
  await getButton().click();
  await waitForTram(CITIES[1]);
  assert.deepEqual(page.errors, []);
});

for (const [viewport, path] of SCREENS.flatMap((screen) => [
  [screen, "/"],
  [screen, "/play"],
])) {
  const name = `${path}, ${viewport.width} by ${viewport.height}`;
  test(`the button lies on the tram and is big enough for a finger, ${name}`, async () => {
    await openFrontPage({ viewport, path });
    await getButton().waitFor();
    const boxes = await page.evaluate(() => {
      const getBox = (selector) =>
        document.querySelector(selector).getBoundingClientRect().toJSON();
      return {
        button: getBox(".scene-tram-button"),
        tram: getBox(".scene-tram-picture"),
        scene: getBox(".scene-window"),
      };
    });
    const { button, tram, scene } = boxes;
    assert.ok(button.width >= SMALLEST_BUTTON && button.height >= SMALLEST_BUTTON);
    assert.ok(button.left >= scene.left && button.top >= scene.top, "all of it shows");
    assert.ok(button.bottom <= scene.bottom);
    // Over the part of the tram that shows.
    const shownLeft = Math.max(tram.left, scene.left + scene.width * 0.06);
    assert.ok(Math.abs(button.left - shownLeft) < 2, `${button.left} and ${shownLeft}`);
    assert.ok(Math.abs(button.top - tram.top) < 2);
    assert.ok(button.right >= tram.right - 2 && button.bottom >= tram.bottom - 2);
  });

  test(`one tram backs out to the left, and the next one comes from there, ${name}`, async () => {
    await openFrontPage({ viewport, path });
    await getButton().waitFor();
    await page.evaluate(() => {
      const view = document.querySelector(".scene-window").getBoundingClientRect();
      window.frames = [];
      (function look() {
        const pictures = [
          ...document.querySelectorAll('.scene-tram-view[data-view="0"] .scene-tram-picture'),
        ];
        const { left, right, bottom } = pictures[0].getBoundingClientRect();
        window.frames.push({
          time: performance.now(),
          count: pictures.length,
          city: pictures[0].href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
          opacity: Number(getComputedStyle(document.querySelector(".scene-tram")).opacity),
          // Not yet behind the soft edge of the window.
          isSeen: right > view.left + view.width * 0.03,
          left,
          right,
          bottom,
        });
        requestAnimationFrame(look);
      })();
    });
    const start = (await page.evaluate(() => window.frames.at(-1))).left;
    await getButton().click();
    await waitForTram(CITIES[1]);
    await waitForStop();
    await page.mouse.move(5, 5);
    // The waiting tram rocks a little at first, and it hops under the mouse.
    await page.waitForFunction(
      () => document.querySelector(".tram-wait").getAnimations().length === 0,
    );
    const frames = await page.evaluate(() => window.frames);
    assert.ok(frames.every(({ count, opacity }) => count === 1 && opacity === 1));
    const isNew = ({ city }) => city === CITIES[1];
    const change = frames.findIndex(isNew);
    assert.ok(
      !frames[change].isSeen && !frames[change - 1].isSeen,
      "it changes its colors in sight",
    );
    assert.ok(frames.slice(change).every(isNew));

    const width = frames[0].right - frames[0].left;
    const rock = (14 / 400) * width * 1.5;
    const furthest = Math.max(...frames.map(({ left }) => left)) - start;
    assert.ok(furthest < MAX_FORWARD + rock, `a tram comes ${furthest} px toward the people`);
    assert.ok(Math.abs(frames.at(-1).left - start) < 1 + rock, "the new one stops somewhere else");
    // It goes back all the way, and then only forward.
    const lefts = frames.map(({ left }) => left);
    const wiggle = 2;
    const back = lefts.slice(lefts.indexOf(Math.max(...lefts.slice(0, change))), change);
    assert.ok(back.every((left, index) => index === 0 || left <= back[index - 1] + wiggle));
    const forward = lefts.slice(change);
    assert.ok(forward.every((left, index) => index === 0 || left >= forward[index - 1] - wiggle));
    // Out of sight only for a moment.
    const unseen = frames.filter(({ isSeen }) => !isSeen).map(({ time }) => time);
    const unseenMs = unseen.at(-1) - unseen[0];
    assert.ok(unseenMs < MAX_UNSEEN_MS, `no tram is there for ${unseenMs} ms`);
  });
}

// ---------- On a question ----------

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

    await getAnswer("top").click();
    await getNextButton().waitFor();
    assert.deepEqual(await getTrams(), [CITIES[index + 1]]);
    await getNextButton().click();
  }
  await page.getByRole("button", { name: "Play again" }).waitFor();
  assert.deepEqual(page.errors, []);
});

test("the button is there only while the tram waits for an answer", async () => {
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await openFrontPage();
  await page.route("**/scene/tracks/**", async (route) => {
    await isFree;
    await route.continue();
  });
  await page.goto(`${origin}/play`);
  await getAnswer("top").waitFor();
  await page.waitForTimeout(300);
  assert.equal(await getButton().count(), 0, "while the pictures of the scene load");
  letGo();
  await getButton().waitFor();

  // The first vote fails, and the second one takes a while.
  let answerVote;
  await page.route("**/votes", (route) => {
    answerVote = route;
  });
  await getAnswer("top").click();
  await page.getByText("Your pick").waitFor();
  assert.equal(await getButton().count(), 0, "while the vote is saved");
  await answerVote.abort();
  await getButton().waitFor();
  await getAnswer("top").click();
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
    await waitForDrive();
    await page.waitForTimeout(waitMs);
    await getAnswer("bottom").click();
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
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await openQuestion();
  await page.route(`**/tram/${CITIES[1]}/**`, async (route) => {
    await isFree;
    await route.continue();
  });
  await getButton().click();
  await page.waitForTimeout(200);
  await recordQuestion();
  await getAnswer("top").click();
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
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await openQuestion();
  // The pictures for after a hit load now, so only the new tram has some to wait for.
  await getAnswer("bottom").hover();
  await page.waitForTimeout(500);
  await page.route(/\/tram\/oslo\/view-[1-4]/, async (route) => {
    await isFree;
    await route.continue();
  });
  await getButton().click();
  await waitForTram(CITIES[1]);
  await recordQuestion();
  await getAnswer("bottom").click();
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
  await getAnswer("top").click();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await getNextButton().waitFor();
  assert.deepEqual(await getTrams(), [CITIES[0]]);
  assert.equal(await getSavedTram(), CITIES[0]);
});

test("a vote that fails while the tram changes: the new tram comes, and the player can pick again", async () => {
  await openQuestion();
  await page.route("**/votes", (route) => route.abort());
  await getButton().click();
  await waitForDrive();
  await getAnswer("top").click();
  await page.getByRole("alert").or(page.getByText("Pick a track again")).first().waitFor({
    state: "attached",
  });
  await waitForTram(CITIES[1]);
  await waitForStop();
  await page.unroute("**/votes");
  await getAnswer("top").click();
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
  await waitForDrive();
  await recordQuestion();
  await getAnswer("top").click();
  await page.getByText("Second?").waitFor();
  assert.deepEqual(await getTrams(), [CITIES[1]]);
  await page.unroute("**/votes");
  await getAnswer("top").click();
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
  await getAnswer("bottom").click();
  await getNextButton().waitFor();
  const wreck = page.locator(".scene-wreck image").first();
  assert.match(await wreck.getAttribute("href"), new RegExp(`/tram/${CITIES[1]}/wreck`));
  assert.notEqual(await getSavedTram(), CITIES[1]);
});

test("with the keyboard, the answers come right after the question, and the tram right before it", async () => {
  await openQuestion();
  await getAnswer("top").click();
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
  await getAnswer("top").click();
  await getNextButton().waitFor();
  const ms = Date.now() - start;
  assert.ok(ms < 700, `the results take ${ms} ms`);
});
