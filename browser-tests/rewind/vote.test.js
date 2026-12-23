// The rewind around the scene: the new vote takes the place of the old one, the result hides, the focus and the words
// for a screen reader, and the place of the button.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PASSENGERS, Vote } from "../../scripts/start-game.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE, WIDE_LAPTOP } from "../helpers/screens.js";
import { getAnswer, holdRequests } from "../helpers/steps.js";
import {
  dilemmas,
  getNext,
  getRewind,
  openQuestion,
  openTab,
  origin,
  page,
  rewind,
  vote,
  waitForQuestion,
} from "./player.js";

const NOTE = /You answered this one before/;
const getMain = (tab = page) => tab.locator("main").innerText();
// The place of each saved vote on the first question: 0 for "Leave it", 1 for "Pull it".
async function getSavedVotes() {
  const { Options } = dilemmas[0];
  const votes = await Vote.findAll({ where: { dilemmaId: dilemmas[0].id }, raw: true });
  return votes.map(({ optionId }) => Options.findIndex(({ id }) => id === optionId));
}

test("the new vote takes the place of the old one", async () => {
  await openQuestion();
  await vote("top");
  await rewind();
  // The old vote stays until the new one comes, so nothing is lost when the player leaves now.
  assert.deepEqual(await getSavedVotes(), [0]);
  await vote("bottom");
  assert.deepEqual(await getSavedVotes(), [1]);
  assert.match(await getMain(), /You're the first to answer this one/);
  assert.doesNotMatch(await getMain(), NOTE);
  assert.match(await getAnswer(page, "bottom").innerText(), /YOUR PICK[^]*100%/i);
  // Again and again, also with the same answer.
  await rewind();
  await vote("bottom");
  assert.deepEqual(await getSavedVotes(), [1]);
  await getNext().click();
  await page.getByText("Second?").waitFor();
});

test("Rewind and the next button stand in the middle as one pair, on every screen", async () => {
  for (const viewport of [WIDE_LAPTOP, LAPTOP, PHONE, SMALL_PHONE, PHONE_ON_ITS_SIDE]) {
    await openQuestion({ viewport });
    await vote("top");
    const [rewindBox, next, leave, pull] = await Promise.all(
      [getRewind(), getNext(), getAnswer(page, "top"), getAnswer(page, "bottom")].map((button) =>
        button.boundingBox(),
      ),
    );
    const middle = (leave.x + pull.x + pull.width) / 2;
    const pairMiddle = (rewindBox.x + next.x + next.width) / 2;
    assert.ok(Math.abs(pairMiddle - middle) < 1, `${viewport.width}px`);
    assert.ok(rewindBox.x + rewindBox.width < next.x);
    await Vote.destroy({ where: {} });
    await page.context().close();
  }
});

test("a player who leaves after a rewind keeps the old vote", async () => {
  await openQuestion();
  await vote("bottom");
  await rewind();
  await page.goto(`${origin}/play`);
  await page.getByText("Second?").waitFor();
  assert.deepEqual(await getSavedVotes(), [1]);
});

test("the result hides from the press until the new vote", async () => {
  await openQuestion();
  await vote("top");
  const answers = ["top", "bottom"].map((side) => getAnswer(page, side));
  const hasPercent = async () => {
    const texts = await Promise.all(answers.map((answer) => answer.innerText()));
    return texts.some((text) => text.includes("100%"));
  };
  assert.equal(await hasPercent(), true);
  await getRewind().click();
  assert.equal(await hasPercent(), false, "during the rewind");
  assert.equal(await getNext().count(), 0);
  assert.doesNotMatch(await getMain(), /Saving your vote/);
  await waitForQuestion();
  assert.equal(await hasPercent(), false, "after it");
  assert.doesNotMatch(await getMain(), /votes? so far|YOUR PICK/i);
  assert.equal(await page.locator(".toy-bar").count(), 0);
});

test("with the keyboard, the focus goes to the question, and a screen reader hears that it is open", async () => {
  await openQuestion();
  await vote("top");
  // The focus is on the next button. Rewind stands before it.
  await page.keyboard.press("Shift+Tab");
  const getFocused = () => page.evaluate(() => document.activeElement.innerText);
  assert.match(await getFocused(), /Rewind/);
  await page.keyboard.press("Enter");
  assert.equal(await getFocused(), "First?");
  await page.keyboard.press("Enter");
  await waitForQuestion();
  await page.waitForFunction(() =>
    document.querySelector("[role=status]").textContent.includes("The dilemma is open again."),
  );
  assert.equal(await getFocused(), "First?");
  await page.keyboard.press("Tab");
  assert.match(await getFocused(), /Leave it/);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await getNext().waitFor();
  assert.deepEqual(await getSavedVotes(), [1]);
});

test("a double press on Rewind, and presses on everything during it, do nothing odd", async () => {
  await openQuestion();
  await vote("top");
  const requests = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) {
      requests.push(request.method());
    }
  });
  const next = await getNext().boundingBox();
  await getRewind().dblclick();
  await getAnswer(page, "bottom").click({ force: true });
  await page.mouse.click(next.x + 20, next.y + 20);
  await page.keyboard.press("Enter");
  await waitForQuestion();
  await page.waitForTimeout(300);
  assert.ok(await page.getByText("First?").isVisible());
  assert.deepEqual(requests, []);
  await vote("bottom");
  assert.deepEqual(requests, ["PUT"]);
});

test("a double press on Rewind with less motion does not pick an answer", async () => {
  await openQuestion({ reducedMotion: "reduce" });
  await vote("top");
  await getRewind().dblclick();
  await waitForQuestion();
  await page.waitForTimeout(300);
  assert.equal(await page.getByText("Your pick").count(), 0);
});

test("no rewind starts while the next question waits for its pictures", async () => {
  await openQuestion({ bottom: PASSENGERS });
  const letGo = await holdRequests(page, "**/backdrops/**");
  await vote("bottom");
  await getNext().click();
  await getRewind().click();
  letGo();
  await page.getByText("Second?").waitFor();
  await waitForQuestion();
});

test("a new vote that fails leaves the old one, and the next try replaces it", async () => {
  await openQuestion();
  await vote("top");
  await rewind();
  await page.route("**/votes", (route) => route.abort());
  await getAnswer(page, "bottom").click();
  await page
    .locator("main")
    .getByText(/Couldn't reach the server/)
    .waitFor();
  assert.deepEqual(await getSavedVotes(), [0]);
  await page.unroute("**/votes");
  await vote("bottom");
  assert.deepEqual(await getSavedVotes(), [1]);
  assert.doesNotMatch(await getMain(), NOTE);
});

test("a slow answer to the new vote says so", async () => {
  await openQuestion();
  await vote("top");
  await rewind();
  const letGo = await holdRequests(page, "**/votes");
  await getAnswer(page, "bottom").click();
  await page.locator("main").getByText("Saving your vote…").waitFor();
  letGo();
  await getNext().waitFor();
  assert.deepEqual(await getSavedVotes(), [1]);
});

test("without cookies the game goes on, and the answer is the new one", async () => {
  await openQuestion();
  await page.route("**/votes", async (route) => {
    const response = await route.fetch({ headers: { ...route.request().headers(), cookie: "" } });
    const headers = response.headers();
    delete headers["set-cookie"];
    await route.fulfill({ response, headers });
  });
  await vote("top");
  await rewind();
  await vote("bottom");
  assert.match(await getAnswer(page, "bottom").innerText(), /YOUR PICK/i);
  assert.doesNotMatch(await getMain(), NOTE);
  await getNext().click();
  await page.getByText("Second?").waitFor();
});

test("with two tabs, the last vote after a rewind counts", async () => {
  await openQuestion();
  const other = await openTab();
  await vote("top");
  // A normal vote in the other tab keeps the first one, and says so.
  await vote("bottom", other);
  assert.match(await getMain(other), NOTE);
  await rewind(other);
  await vote("bottom", other);
  assert.doesNotMatch(await getMain(other), NOTE);
  assert.deepEqual(await getSavedVotes(), [1]);
  await page.bringToFront();
  await rewind();
  await vote("top");
  assert.doesNotMatch(await getMain(), NOTE);
  assert.deepEqual(await getSavedVotes(), [0]);
  assert.deepEqual(other.errors, []);
});

test("on the last question too: the end screen uses the new vote", async () => {
  await openQuestion();
  await vote("top");
  await getNext().click();
  await page.getByText("Second?").waitFor();
  await vote("top");
  assert.equal(await getNext().innerText(), "See your verdict");
  await rewind();
  await vote("bottom");
  await getNext().click();
  await page.getByText("All your answers").click();
  assert.match(await page.locator("details").innerText(), /Leave it[^]*Pull it/);
  assert.equal(await Vote.count(), 2);
});

const SCREENS = [
  SMALL_PHONE,
  { width: 360, height: 640 },
  PHONE,
  PHONE_ON_ITS_SIDE,
  LAPTOP,
  WIDE_LAPTOP,
];

test("Rewind is a big enough button next to the next one, and moves nothing", async () => {
  for (const viewport of SCREENS) {
    const size = `${viewport.width} x ${viewport.height}`;
    await openQuestion({ viewport, isMobile: true, hasTouch: true });
    for (const question of ["First?", "Second?"]) {
      await page.getByText(question).waitFor();
      await vote("top");
      await page.waitForTimeout(500);
      const [back, next] = [await getRewind().boundingBox(), await getNext().boundingBox()];
      assert.ok(back.width >= 44 && back.height >= 44, `${size}: ${back.width} x ${back.height}`);
      assert.ok(back.x >= 0 && back.x + back.width + 6 <= next.x, `${size}: next to it`);
      assert.ok(next.x + next.width <= viewport.width, `${size}: inside`);
      assert.equal(back.y + back.height, next.y + next.height, size);
      // The scene, the question and the two answers, which have a picture of the lever.
      const places = () =>
        page.evaluate(() =>
          [...document.querySelectorAll(".scene-window, h1, main button:has(img)")].map((part) => {
            const { x, y, width, height } = part.getBoundingClientRect();
            return [x, y, width, height];
          }),
        );
      const atResult = await places();
      await getRewind().click();
      assert.deepEqual(await places(), atResult, `${size}: at the press`);
      await waitForQuestion();
      assert.deepEqual(await places(), atResult, `${size}: after it`);
      await vote("top");
      await getNext().click();
    }
    await page.context().close();
    await Vote.destroy({ where: {} });
  }
});
