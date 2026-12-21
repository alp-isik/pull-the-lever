// Check the faces of the dolls in the built game in Chrome. Calm, they look at the player. When the player
// points at the answer that hits them (mouse, keyboard or finger), they look at the player in fear, and when
// the player points away they stay in fear until their "phew", breathe out with it, and are calm again (not
// while the mouse still sweeps over the answers). From the vote to the hit they look at the tram. After
// the first hit the others cry, or are in shock when the tram hit a thing or derailed. The tied dolls
// change one after the other. The passengers are not tied: their hands go up and down in steps, and turn
// back halfway when the player points at the other answer. It also checks that a doll does not jump when its face changes, that children and
// animals get no blood, that a dilemma loads only the pictures of its own dolls and its own tram, in their
// order, and that an early point or vote waits for them. It uses a database in memory.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  OTHER_SIDE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  waitForPictures,
} from "../start-game.js";

const LAPTOP = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
// Its page is taller than the screen, so a finger can scroll it.
const SMALL_PHONE = { viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true };
// 24 roles, and the plain dolls of "5 people": 1 to 5 on the top track, 2 to 6 on the bottom one.
const ROLE_LABELS = [
  "The man who tied them",
  "1 railway worker",
  "1 selfie-taker",
  "1 child",
  "1 murderer",
  "1 bank robber",
  "1 surgeon",
  "1 cancer scientist",
  "1 aged 90",
  "A pregnant woman",
  "You",
  "Your mother",
  "1 baby",
  "1 teenager",
  "1 teacher",
  "1 nurse",
  "1 firefighter",
  "1 homeless man",
  "1 rich CEO",
  "Your boss",
  "Your grandma",
  "Your dad",
  "Your dog",
  "1 who begs",
];
// How far the head, the soles and the middle line may move at a change of face, in scene units.
// One unit is about 0.6 pixels on a laptop.
const MAX_FACE_JUMP = 2;
// The pictures of an untied doll while its hands go up, in order.
const HANDS_UP = ["calm", "quarter", "half", "threequarter", "scared"];
// The pictures of a tied doll before the tram hits it, and of an untied one, which also has the steps of its
// hands.
const PICTURE_COUNTS = { tied: 5, untied: 6 };
const PASSENGERS = { label: "2 passengers", people: 2 };
// After the first hit, all the others have changed their face after this long.
const ALL_CHANGED_MS = 400;
// After the mouse leaves the answers, the dolls stay in fear until their "phew": this long after the leave,
// or later, up to half a second after their fright (sceneSounds.js).
const SETTLE_MS = 300;
const HEARD_FEAR_MS = 500;

let browser;
let origin;
let dilemma;

before(async () => {
  ({ browser, origin } = await startGame());
  dilemma = await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
});

after(stopGame);

// A new player on the dilemma, with every picture there. top, bottom: what stands on each track, as
// { label, people }.
async function openPlayPage(options) {
  const page = await startPlayPage(options);
  await waitForPictures(page);
  return page;
}

// The same, but the pictures may still load. prepare changes the page before it opens.
async function startPlayPage({
  device = LAPTOP,
  top = FIVE_PEOPLE,
  bottom = FIVE_PEOPLE,
  prepare = () => {},
  ...options
} = {}) {
  await updateDilemma(dilemma.id, "First?", toTrack(top), toTrack(bottom));
  const context = await browser.newContext({ ...device, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.dollPictures = new Set();
  page.pictures = [];
  page.on("request", (request) => {
    page.pictures.push(request.url().split("/scene/").at(-1));
    const picture = request.url().match(/\/dolls\/([a-z]+\/[a-z]+(-\d)?\/[a-z]+)-[^/]*\.webp/);
    if (picture) {
      page.dollPictures.add(picture[1]);
    }
  });
  await prepare(page);
  await page.goto(`${origin}/play`);
  await page.getByRole("button", { name: ANSWERS.top }).waitFor();
  return page;
}

// The picture that each doll on a track shows now, left to right, or all that it shows ("calm and
// half"), if there are more than one. side: "top", "bottom" or "tram", for the passengers in the view of
// the tram from the side. Runs in the page.
function getPicturesInPage(side) {
  const place =
    side === "tram"
      ? '.scene-tram-view[data-view="0"]'
      : `.scene-round .scene-item[data-side="${side}"]`;
  const dolls = [...document.querySelectorAll(`${place} .scene-doll-pictures`)];
  dolls.sort((a, b) => a.dataset.index - b.dataset.index);
  return dolls.map((doll) =>
    [...doll.querySelectorAll("image")]
      .filter((image) => getComputedStyle(image).opacity > 0.01)
      .map((image) => image.href.baseVal.match(/\/dolls\/[^/]+\/[^/]+\/([a-z]+)/)[1])
      .join(" and "),
  );
}

function getPictures(page, side) {
  return page.evaluate(getPicturesInPage, side);
}

// The face that every doll on each track shows now, or every face, if they differ.
async function getFaces(page) {
  const [top, bottom] = [await getPictures(page, "top"), await getPictures(page, "bottom")];
  return { top: [...new Set(top)].join(", "), bottom: [...new Set(bottom)].join(", ") };
}

async function waitForFrame(page) {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

// Waits until no face changes, no hands go up or down, and nobody breathes out.
async function waitForFaces(page) {
  await waitForFrame(page);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        ({ transitionProperty, animationName }) =>
          transitionProperty !== "--picture" && animationName !== "scene-breathe-out",
      ),
  );
}

// After a leave: waits until the "phew" has come and gone, and the faces are still.
async function waitForRelief(page) {
  await page.waitForTimeout(HEARD_FEAR_MS + 50);
  await waitForFaces(page);
}

const CALM = { top: "calm", bottom: "calm" };

for (const reducedMotion of ["no-preference", "reduce"]) {
  for (const side of ["top", "bottom"]) {
    test(`the mouse on the ${side} answer, motion: ${reducedMotion}`, async () => {
      const page = await openPlayPage({ reducedMotion });
      // With reduced motion the faces change at once.
      const waitForChange = reducedMotion === "reduce" ? waitForFrame : waitForFaces;
      assert.deepEqual(await getFaces(page), CALM);
      const textBefore = await page.locator("main").ariaSnapshot();

      await page.getByRole("button", { name: ANSWERS[side] }).hover();
      await waitForChange(page);
      assert.deepEqual(await getFaces(page), { ...CALM, [side]: "scared" });
      // Nothing new for a screen reader.
      assert.equal(await page.locator("main").ariaSnapshot(), textBefore);

      await page.mouse.move(5, 5);
      await waitForRelief(page);
      assert.deepEqual(await getFaces(page), CALM);
      await page.context().close();
    });
  }
}

// Notes the pictures of the dolls on a side in every frame, as one line for each change.
async function recordPictures(page, side) {
  await page.evaluate(
    ([source, side]) => {
      const getPictures = new Function(`return ${source}`)();
      window.seenPictures = [getPictures(side)];
      (function look() {
        const now = getPictures(side);
        if (now.join() !== window.seenPictures.at(-1).join()) {
          window.seenPictures.push(now);
        }
        requestAnimationFrame(look);
      })();
    },
    [getPicturesInPage.toString(), side],
  );
}

test("the faces of tied dolls change one after the other, with no other picture between", async () => {
  const page = await openPlayPage();
  await recordPictures(page, "top");
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  const seen = await page.evaluate(() => window.seenPictures);
  await page.context().close();
  assertRowChange(seen, "calm", "scared");
});

// The dolls of a row change from one face to another, the first one first. seen: see recordPictures.
function assertRowChange(seen, from, to) {
  assert.deepEqual(seen[0], Array(5).fill(from));
  assert.deepEqual(seen.at(-1), Array(5).fill(to));
  assert.ok(seen.length > 2, "all of them change in one frame");
  for (const faces of seen) {
    const changed = faces.filter((face) => face === to).length;
    assert.deepEqual(faces, [...Array(changed).fill(to), ...Array(5 - changed).fill(from)]);
  }
}

test("at the vote the dolls in danger look from the player to the tram, until the hit", async () => {
  const page = await openPlayPage();
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  await recordPictures(page, "top");
  const firstHitMs = await voteAndFindHit(page, "top");
  assertRowChange(await page.evaluate(() => window.seenPictures), "scared", "watching");
  assert.equal((await getFacesAt(page, firstHitMs - 10)).top, "watching");
  await page.context().close();
});

// The faces of a row in the order they came, each change once: ["scared", "relieved", "calm"].
function getFaceOrder(seen) {
  const faces = seen.map((dolls) => [...new Set(dolls)].join(", "));
  return faces.filter((face, index) => face !== faces[index - 1] && !face.includes(", "));
}

test("when the player points away, tied dolls stay in fear until the phew, breathe out with it, and are calm", async () => {
  const page = await openPlayPage();
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  await page.waitForTimeout(600);
  await recordPictures(page, "top");
  const leftAt = await page.evaluate(() => performance.now());
  await page.mouse.move(5, 5);
  await page.waitForTimeout(150);
  assert.equal((await getFaces(page)).top, "scared");
  const relievedAt = await page.evaluate(async () => {
    while (!window.seenPictures.at(-1).includes("relieved")) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return performance.now();
  });
  const waitMs = relievedAt - leftAt;
  assert.ok(
    waitMs >= SETTLE_MS - 20 && waitMs < SETTLE_MS + 150,
    `they breathe out ${waitMs} ms after the leave`,
  );
  await waitForFaces(page);
  const seen = await page.evaluate(() => window.seenPictures);
  await page.context().close();
  assert.deepEqual(getFaceOrder(seen), ["scared", "relieved", "calm"]);
});

test("after a quick touch, the dolls stay in fear until their phew, and then breathe out", async () => {
  const page = await openPlayPage();
  await recordPictures(page, "top");
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await page.waitForTimeout(250);
  await page.mouse.move(5, 5);
  await waitForRelief(page);
  const seen = await page.evaluate(() => window.seenPictures);
  await page.context().close();
  assert.deepEqual(getFaceOrder(seen), ["calm", "scared", "relieved", "calm"]);
});

test("while the mouse sweeps over the answers, the dolls are scared at each point, and breathe out only after it stops", async () => {
  const page = await openPlayPage();
  await recordPictures(page, "top");
  // Away for less than the settle time between the answers.
  for (const side of ["top", "bottom", "top"]) {
    await page.getByRole("button", { name: ANSWERS[side] }).hover();
    await page.waitForTimeout(700);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(150);
  }
  let seen = await page.evaluate(() => window.seenPictures);
  assert.deepEqual(getFaceOrder(seen), ["calm", "scared", "calm", "scared"]);
  // The stop.
  await waitForRelief(page);
  seen = await page.evaluate(() => window.seenPictures);
  assert.deepEqual(getFaceOrder(seen), ["calm", "scared", "calm", "scared", "relieved", "calm"]);
  await page.context().close();
});

// The recorded steps as numbers: 0 is calm and 4 is scared. A list of moments, each with the step
// of every doll.
async function getRecordedSteps(page) {
  const seen = await page.evaluate(() => window.seenPictures);
  return seen.map((dolls) => dolls.map((picture) => HANDS_UP.indexOf(picture)));
}

test("the hands of the passengers go up and down step by step, one after the other", async () => {
  const page = await openPlayPage({ bottom: { label: "5 passengers", people: 5 } });
  await recordPictures(page, "tram");
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await waitForFaces(page);
  const up = await getRecordedSteps(page);
  assert.deepEqual(up[0], [0, 0, 0, 0, 0]);
  assert.deepEqual(up.at(-1), [4, 4, 4, 4, 4]);
  // The first doll is ahead of the last one on the way, and no doll is ahead of the one before it.
  assert.ok(up.some((steps) => steps[0] - steps[4] >= 2));
  assert.ok(
    up.every((steps) => steps.every((step, index) => index === 0 || step <= steps[index - 1])),
  );

  await page.mouse.move(5, 5);
  await waitForRelief(page);
  const down = (await getRecordedSteps(page)).slice(up.length);
  assert.deepEqual(down.at(-1), [0, 0, 0, 0, 0]);
  assert.ok(down.some((steps) => steps[4] - steps[0] >= 2));
  for (const step of [1, 2, 3]) {
    assert.ok(
      up.some((steps) => steps.includes(step)),
      `no step ${step} on the way up`,
    );
    assert.ok(
      down.some((steps) => steps.includes(step)),
      `no step ${step} on the way down`,
    );
  }
  await page.context().close();
});

test("hands that are halfway up go down from there, when the player points at the other answer", async () => {
  const page = await openPlayPage({ bottom: PASSENGERS });
  await recordPictures(page, "tram");
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await page.waitForFunction(() => window.seenPictures.at(-1)[0] === "half");
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  const steps = (await getRecordedSteps(page)).map((dolls) => dolls[0]);
  const highest = Math.max(...steps);
  assert.ok(highest === 2 || highest === 3, `the first doll went up to step ${highest}`);
  assert.equal(steps.at(-1), 0);
  // Up to the highest step and down again, with no step up on the way down.
  const way = steps.filter((step, index) => step !== steps[index - 1]);
  const top = way.indexOf(highest);
  assert.ok(way.every((step, index) => index === 0 || step > way[index - 1] === index <= top));
  await page.context().close();
});

test("the keyboard focus on each answer", async () => {
  const page = await openPlayPage();
  const isFocused = (side) =>
    page
      .getByRole("button", { name: ANSWERS[side] })
      .evaluate((card) => card === document.activeElement);
  while (!(await isFocused("top"))) {
    await page.keyboard.press("Tab");
  }
  await waitForFaces(page);
  assert.deepEqual(await getFaces(page), { top: "scared", bottom: "calm" });
  await page.keyboard.press("Tab");
  assert.ok(await isFocused("bottom"));
  await waitForFaces(page);
  assert.deepEqual(await getFaces(page), { top: "calm", bottom: "scared" });
  await page.keyboard.press("Tab");
  await waitForRelief(page);
  assert.deepEqual(await getFaces(page), CALM);
  await page.context().close();
});

// Puts a finger down on an answer. Returns a function that sends the next touch events.
async function touchAnswer(page, side) {
  const devTools = await page.context().newCDPSession(page);
  const box = await page.getByRole("button", { name: ANSWERS[side] }).boundingBox();
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const send = (type, touchPoints) =>
    devTools.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [finger]);
  await waitForFaces(page);
  return { finger, send };
}

test("a finger that goes down on an answer, and then scrolls", async () => {
  const page = await openPlayPage({ device: SMALL_PHONE });
  const { finger, send } = await touchAnswer(page, "bottom");
  assert.deepEqual(await getFaces(page), { top: "calm", bottom: "scared" });
  for (let moved = 15; moved <= 90; moved += 15) {
    await send("touchMove", [{ x: finger.x, y: finger.y - moved }]);
  }
  await waitForRelief(page);
  assert.deepEqual(await getFaces(page), CALM);
  await send("touchEnd", []);
  await waitForFaces(page);
  assert.deepEqual(await getFaces(page), CALM);
  assert.equal(await page.getByText("Your pick").count(), 0);
  await page.context().close();
});

test("a tap: the dolls stay in fear from the finger to the drive", async () => {
  const page = await openPlayPage({ device: PHONE });
  const { send } = await touchAnswer(page, "bottom");
  await page.evaluate(() => {
    window.seenFaces = new Set();
    const group = document.querySelector('.scene-round .scene-dolls[data-side="bottom"]');
    (function look() {
      window.seenFaces.add(group.dataset.face);
      requestAnimationFrame(look);
    })();
  });
  await send("touchEnd", []);
  await page.getByText("Your pick").waitFor();
  await waitForFaces(page);
  assert.deepEqual(await page.evaluate(() => [...window.seenFaces]), ["scared", "watching"]);
  await page.context().close();
});

// Votes, stops the drive, and returns when the tram hits the first doll or thing.
async function voteAndFindHit(page, side) {
  await page.getByRole("button", { name: ANSWERS[side] }).click();
  await page.waitForFunction(() =>
    document.getAnimations().some((a) => a.effect.target.matches(".scene-tram-move")),
  );
  await waitForFaces(page);
  return page.evaluate((side) => {
    const stage = document.querySelector(".scene-stage");
    window.drive = document
      .getAnimations()
      .filter((a) => !(a instanceof CSSAnimation || a instanceof CSSTransition))
      .filter((a) => stage.contains(a.effect.target));
    window.drive.forEach((animation) => animation.pause());
    const hits = window.drive.filter(({ effect }) =>
      effect.target.closest(`.scene-item[data-side="${side}"]`),
    );
    // A tied doll wriggles harder from the vote on (delay 0). What the hit starts comes later.
    const delays = hits.map(({ effect }) => effect.getTiming().delay);
    return Math.min(...delays.filter((delay) => delay > 0));
  }, side);
}

async function getFacesAt(page, ms) {
  await page.evaluate((ms) => window.drive.forEach((a) => (a.currentTime = ms)), ms);
  return getFaces(page);
}

for (const side of ["top", "bottom"]) {
  test(`after a vote for the ${side} track, the others cry from the first hit`, async () => {
    const page = await openPlayPage();
    const firstHitMs = await voteAndFindHit(page, side);
    const standing = OTHER_SIDE[side];
    assert.deepEqual(await getFacesAt(page, firstHitMs - 10), {
      [side]: "watching",
      [standing]: "calm",
    });
    // The first of the others cries at once, and a moment later all of them.
    await getFacesAt(page, firstHitMs + 10);
    const reaction = await getPictures(page, standing);
    assert.deepEqual(reaction, ["crying", "calm", "calm", "calm", "calm"]);
    assert.deepEqual(await getFacesAt(page, firstHitMs + ALL_CHANGED_MS), {
      [side]: "watching",
      [standing]: "crying",
    });
    await page.context().close();
  });
}

// Who or what the tram hits after "Pull it", and the face of the people on the main track then.
const REACTIONS = [
  [{ label: "Your ex's car", people: 1 }, "scared"],
  [{ label: "Bag of money", people: 1 }, "scared"],
  [PASSENGERS, "scared"],
  [{ label: "Your dog", people: 1 }, "crying"],
  [{ label: "You", people: 1 }, "crying"],
];

for (const [bottom, face] of REACTIONS) {
  test(`after the hit of "${bottom.label}", the others are ${face}`, async () => {
    const page = await openPlayPage({ bottom });
    const firstHitMs = await voteAndFindHit(page, "bottom");
    assert.equal((await getFacesAt(page, firstHitMs - 10)).top, "calm");
    assert.equal((await getFacesAt(page, firstHitMs + ALL_CHANGED_MS)).top, face);
    assert.equal((await getFacesAt(page, 60_000)).top, face);
    await page.context().close();
  });
}

// The face of the passengers in the windows of the tram, in all its views.
function getPassengerFaces(page) {
  return page.evaluate(() => {
    const faces = [...document.querySelectorAll(".scene-tram-move .scene-picture")];
    const shown = faces.filter((image) => getComputedStyle(image).opacity > 0.01);
    return { count: shown.length, faces: [...new Set(shown.map((image) => image.dataset.face))] };
  });
}

test("the passengers in the tram are scared when the player points at the derail", async () => {
  const page = await openPlayPage({ bottom: PASSENGERS });
  // 2 passengers in each of the 4 painted views of the tram.
  assert.deepEqual(await getPassengerFaces(page), { count: 8, faces: ["calm"] });
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await waitForFaces(page);
  assert.deepEqual(await getPassengerFaces(page), { count: 8, faces: ["scared"] });
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  assert.deepEqual(await getPassengerFaces(page), { count: 8, faces: ["calm"] });
  const firstHitMs = await voteAndFindHit(page, "top");
  await getFacesAt(page, firstHitMs + ALL_CHANGED_MS);
  assert.deepEqual(await getPassengerFaces(page), { count: 8, faces: ["crying"] });
  await page.context().close();
});

// The player on the lower track: if it trembles, and if it shows with the hands down or up.
function getPlayerOnTrack(page) {
  return page.locator(".scene-round .scene-player").evaluate((player) => {
    const isShown = (part) => getComputedStyle(player.querySelector(part)).opacity > 0.01;
    const animations = player.getAnimations({ subtree: true });
    return {
      isTrembling: animations.some(({ animationName }) => animationName === "scene-tremble"),
      hasHandsDown: isShown(".scene-hands-down"),
      hasHandsUp: isShown(".scene-hands-up"),
    };
  });
}

test("the player on the track raises the hands when the player points at the pull", async () => {
  const atEase = { isTrembling: false, hasHandsDown: true, hasHandsUp: false };
  const inFear = { isTrembling: true, hasHandsDown: false, hasHandsUp: true };
  const page = await openPlayPage({ bottom: { label: "You", people: 1 } });
  assert.deepEqual(await getPlayerOnTrack(page), atEase);
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await waitForFaces(page);
  assert.deepEqual(await getPlayerOnTrack(page), inFear);
  const { shown } = await page.locator(".scene-hands-up .scene-doll-pictures").evaluate((doll) => ({
    shown: [...doll.children].filter((image) => getComputedStyle(image).opacity > 0.01).length,
  }));
  assert.equal(shown, 1);
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  assert.deepEqual(await getPlayerOnTrack(page), atEase);

  // The vote needs a hand for the lever at once.
  await page.getByRole("button", { name: ANSWERS.bottom }).hover();
  await waitForFaces(page);
  await voteAndFindHit(page, "bottom");
  const parts = await page.locator(".scene-round .scene-player").evaluate((player) => ({
    handsDown: getComputedStyle(player.querySelector(".scene-hands-down")).opacity,
    handsUp: player.querySelectorAll(".scene-hands-up").length,
  }));
  assert.deepEqual(parts, { handsDown: "1", handsUp: 0 });
  await page.context().close();
});

test("children and animals get no blood", async () => {
  const bloodless = ["1 child", "1 baby", "Your dog"];
  for (const label of [...bloodless, "1 person", "A pregnant woman"]) {
    const track = { label, people: 1 };
    const page = await openPlayPage({ top: track, bottom: track });
    const bloodCount = await page.locator(".scene-round .scene-blood").count();
    assert.equal(bloodCount, bloodless.includes(label) ? 0 : 2, label);
    await page.context().close();
  }
});

// Where the paint of each face of every doll is, in scene units: the top of the head, the soles and
// the middle line, which runs through the middle of the head. Runs in the page.
function measureFaces() {
  const view = '.scene-tram-view[data-view="0"]';
  const places = [".scene-item", ".scene-hands-up", view].map((place) => `.scene-round ${place}`);
  return places
    .flatMap((place) => [...document.querySelectorAll(`${place} .scene-doll-pictures`)])
    .map((doll) =>
      [...doll.querySelectorAll("image")].map((image) => {
        const [width, height] = ["width", "height"].map((name) => Number(image.getAttribute(name)));
        const scale = 2;
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(width * scale);
        canvas.height = Math.ceil(height * scale);
        const context = canvas.getContext("2d");
        context.scale(scale, scale);
        context.drawImage(image, 0, 0, width, height);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        const hasPaint = (x, y) => data[(y * canvas.width + x) * 4 + 3] > 128;
        const rows = Array.from({ length: canvas.height }, (_, y) => y);
        const columns = Array.from({ length: canvas.width }, (_, x) => x);
        const bodyRows = rows.filter((y) => columns.some((x) => hasPaint(x, y)));
        const headRows = bodyRows.slice(0, Math.round(bodyRows.length * 0.25));
        const headColumns = columns.filter((x) => headRows.some((y) => hasPaint(x, y)));
        return {
          picture: image.href.baseVal.match(/\/dolls\/([^/]+\/[^/]+\/[a-z]+)/)[1],
          top: bodyRows[0] / scale,
          soles: bodyRows.at(-1) / scale,
          middle: (headColumns[0] + headColumns.at(-1)) / 2 / scale,
          place: image.getAttribute("x") + " " + image.getAttribute("y"),
        };
      }),
    );
}

// The pictures for after a hit load when the player points at an answer.
async function loadAllPictures(page) {
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await page.waitForFunction(() => !document.querySelector(".scene-stage image:not([href])"));
  await waitForPictures(page);
}

test("no doll jumps when its face changes", async () => {
  const problems = [];
  const measured = new Set();
  const casts = [
    FIVE_PEOPLE,
    { label: "3 influencers", people: 3 },
    { label: "5 passengers", people: 5 },
    ...ROLE_LABELS.map((label) => ({ label, people: 1 })),
  ];
  for (const cast of casts) {
    const page = await openPlayPage({ top: cast, bottom: cast });
    await loadAllPictures(page);
    for (const faces of await page.evaluate(measureFaces)) {
      const name = faces[0].picture.replace("/calm", "");
      assert.equal(faces.length, PICTURE_COUNTS[name.split("/")[0]], name);
      measured.add(name);
      for (const face of faces) {
        for (const part of ["top", "soles", "middle"]) {
          const jump = Math.abs(face[part] - faces[0][part]);
          if (jump > MAX_FACE_JUMP) {
            problems.push(`${face.picture}: its ${part} moves ${jump.toFixed(1)} units`);
          }
        }
        assert.equal(face.place, faces[0].place);
      }
    }
    await page.context().close();
  }
  // 33 tied dolls, and the untied ones: the player and 5 passengers.
  assert.equal(measured.size, 39);
  assert.deepEqual(problems, []);
});

// Holds back the pictures whose address matches. Returns a function that lets them go: "continue", or
// "abort", as when the line breaks.
async function holdPictures(page, address) {
  const held = [];
  let end = null;
  await page.route(address, (route) => (end ? route[end]() : held.push(route)));
  return async (way) => {
    end = way;
    await Promise.all(held.map((route) => route[way]()));
  };
}

// Every picture of the first dilemma that nobody sees before the vote.
const HIDDEN_PICTURES =
  /\/(dolls\/.+\/(?!calm)|effects\/|player\/(?!rest)|tram\/.+\/(?!view-0))[^/]*\.webp/;

test("the hidden pictures load after the ones that show, and all when the player points", async () => {
  for (const isPointing of [false, true]) {
    let letGo;
    const page = await startPlayPage({
      prepare: async (page) => {
        letGo = await holdPictures(page, /\/tracks\/turnout/);
      },
    });
    const getHidden = () => page.pictures.filter((name) => HIDDEN_PICTURES.test(`/${name}`));
    await page.waitForTimeout(500);
    assert.deepEqual(getHidden(), []);
    if (isPointing) {
      await page.getByRole("button", { name: ANSWERS.top }).hover();
    } else {
      await letGo("continue");
    }
    await page.waitForTimeout(500);
    // Every picture that can show before a hit is asked for now. The ones for after a hit wait until the
    // player points at an answer.
    const notAsked = await page.evaluate((asked) => {
      const isAsked = ({ href }) => asked.includes(href.baseVal.split("/scene/")[1]);
      return [...document.querySelectorAll(".scene-stage image")]
        .filter((image) => !isAsked(image))
        .map((image) => image.dataset.face ?? image.classList[1]);
    }, page.pictures);
    const afterHit = isPointing ? [] : ["crying", "scene-blood", "scene-dead"];
    assert.deepEqual([...new Set(notAsked)].sort(), afterHit);
    assert.ok(getHidden().length > 0);
    await page.context().close();
  }
});

// Notes in every frame if the calm dolls, the player and the tram stand there as before the vote.
async function watchScene(page) {
  await page.evaluate(() => {
    const stage = document.querySelector(".scene-stage");
    const shown = '.scene-round [data-face="calm"].scene-picture, .scene-player-frame:first-child';
    window.changes = 0;
    (function look() {
      const isCalm = [...stage.querySelectorAll(shown)].every(
        (image) => getComputedStyle(image).opacity === "1",
      );
      const isWaiting = !document
        .getAnimations()
        .some(({ effect }) => effect.target.matches(".scene-tram-move"));
      window.changes += isCalm && isWaiting ? 0 : 1;
      requestAnimationFrame(look);
    })();
  });
}

// The dolls keep their calm picture and the tram waits, until the pictures come ("continue"), fail
// ("abort") or do not answer in time ("no answer").
for (const way of ["continue", "abort", "no answer"]) {
  test(`a point and a vote before the hidden pictures are there, then: ${way}`, async () => {
    let letGo;
    const page = await startPlayPage({
      prepare: async (page) => {
        letGo = await holdPictures(page, HIDDEN_PICTURES);
      },
    });
    await watchScene(page);
    await page.getByRole("button", { name: ANSWERS.top }).hover();
    await page.waitForTimeout(500);
    assert.deepEqual(await getFaces(page), CALM);
    await page.getByRole("button", { name: ANSWERS.top }).click();
    await page.getByText("Your pick").waitFor();
    // Longer than a drive needs to its first hit: the result waits with the tram.
    await page.waitForTimeout(3000);
    assert.equal(await page.evaluate(() => window.changes), 0);
    const next = page.getByRole("button", { name: /Next dilemma|See your/ });
    assert.equal(await next.count(), 0);

    if (way !== "no answer") {
      await letGo(way);
    }
    // Longer than PICTURES_LIMIT_MS in sprites.js.
    await page.waitForFunction(() => window.changes > 0, undefined, { timeout: 15000 });
    await waitForFaces(page);
    assert.equal((await getFaces(page)).top, "watching");
    await next.waitFor();
    await page.context().close();
  });
}

test("a dilemma loads only the pictures of its own dolls and its own tram", async () => {
  const robbers = { label: "5 bank robbers", people: 5 };
  const page = await openPlayPage({ top: robbers, bottom: robbers });
  await page.waitForLoadState("networkidle");
  const beforeHit = ["calm", "relieved", "scared", "watching"];
  const getNames = (pictures) => pictures.map((picture) => `tied/robber/${picture}`).sort();
  assert.deepEqual([...page.dollPictures].sort(), getNames(beforeHit));
  await loadAllPictures(page);
  assert.deepEqual([...page.dollPictures].sort(), getNames([...beforeHit, "crying", "dead"]));
  const things = page.pictures.filter((name) =>
    /^(things|effects\/dust|tram\/[a-z]+\/wreck|player\/lever)/.test(name),
  );
  assert.deepEqual(things, []);
  const trams = page.pictures.map((name) => name.match(/^tram\/([a-z]+)\//)?.[1]);
  assert.equal(new Set(trams.filter((city) => city !== undefined)).size, 1);
  await page.context().close();
});
