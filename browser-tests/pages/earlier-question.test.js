// The ways back to an earlier question: the arrows over the question, and "Play it again" on the end screen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vote } from "../../scripts/start-game.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "../helpers/screens.js";
import { card, openPage, origin, page, waitForFocus } from "./player.js";

const back = () => card("Back to dilemma 1");
const forward = () => card("On to dilemma 2");
const nextButton = () => card(/Next dilemma|See your verdict/);
const lastPick = () => page.getByText("Last pick");

// So long after "Play it again" a click is no part of a double click any more (PlayPage.jsx).
const DOUBLE_CLICK_MS = 400;

async function vote(answer) {
  await card(answer).click();
  await nextButton().waitFor();
}

// The first question has the answer "Leave it", and the second one is open.
async function openSecondQuestion(viewport) {
  await openPage("/play", viewport);
  await vote(/Leave it/);
  await nextButton().click();
  await waitForFocus("Second question?");
}

// The place of each saved answer, by its question: 0 for "Leave it", 1 for "Pull it".
async function getSavedAnswers() {
  const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  return dilemmas.map(({ options, pickedOptionId }) =>
    options.findIndex(({ id }) => id === pickedOptionId),
  );
}

test("an arrow opens the question before, its old vote stays until a new pick, and Next goes on to the open one", async () => {
  await openSecondQuestion();
  await back().click();
  await waitForFocus("First question?");
  assert.match(await card(/Leave it/).innerText(), /Last pick/i);
  assert.equal(await lastPick().count(), 1);
  assert.deepEqual(await getSavedAnswers(), [0, -1]);

  await vote(/Pull it/);
  assert.equal(await lastPick().count(), 0);
  assert.deepEqual(await getSavedAnswers(), [1, -1]);
  await nextButton().click();
  await waitForFocus("Second question?");
  assert.equal(await Vote.count(), 1);
});

test("the arrow forward leads back to the open question without a new pick", async () => {
  await openSecondQuestion();
  assert.equal(await forward().count(), 0);
  await back().click();
  await waitForFocus("First question?");
  assert.equal(await back().count(), 0);
  await forward().click();
  await waitForFocus("Second question?");
  assert.deepEqual(await getSavedAnswers(), [0, -1]);
});

test("the arrows wait for the trolley: none works while it comes, drives or runs back", async () => {
  await openSecondQuestion();
  // The trolley drives into the question.
  assert.equal(await back().getAttribute("aria-disabled"), "true");
  await back().click({ force: true });
  await page.locator('button[aria-label="Back to dilemma 1"][aria-disabled="false"]').waitFor();
  await card(/Pull it/).click();
  await back().click({ force: true });
  await nextButton().waitFor();
  assert.ok(await page.getByText("Second question?").isVisible());
  await card(/Rewind/).click();
  await back().click({ force: true });
  await page.getByText("Pick a track.", { exact: true }).waitFor();
  assert.ok(await page.getByText("Second question?").isVisible());
  // It works after the results too.
  await vote(/Pull it/);
  await back().click();
  await waitForFocus("First question?");
});

test("the arrows are 44px to touch, and nothing moves when they come and go", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE, PHONE_ON_ITS_SIDE]) {
    await openPage("/play", viewport);
    const getPlaces = async () => {
      const line = await page.getByText(/^Dilemma \d of 2$/).boundingBox();
      const scene = await page.locator(".scene-box").boundingBox();
      return [line, scene];
    };
    const places = await getPlaces();
    await vote(/Leave it/);
    await nextButton().click();
    await waitForFocus("Second question?");
    await page.waitForTimeout(300);
    assert.deepEqual(await getPlaces(), places, `${viewport.width}px`);
    const isHit = await back().evaluate((button) => {
      const { x, y } = button.getBoundingClientRect();
      const corners = [1, 43].flatMap((left) => [1, 43].map((top) => [x + left, y + top]));
      return corners.every(([left, top]) => document.elementFromPoint(left, top) === button);
    });
    assert.ok(isHit, `${viewport.width}px`);
    await page.context().close();
  }
});

test("a vote that failed on the way does not come back as an old answer", async () => {
  await openSecondQuestion();
  await page.locator('button[aria-label="Back to dilemma 1"][aria-disabled="false"]').waitFor();
  // The server saves the vote, and its answer gets lost.
  await page.route("**/votes", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await card(/Leave it/).click();
  await page
    .locator("main")
    .getByText(/Couldn't reach the server/)
    .waitFor();
  await page.unroute("**/votes");
  await back().click();
  await waitForFocus("First question?");
  await vote(/Pull it/);
  await nextButton().click();
  await waitForFocus("Second question?");
  await vote(/Pull it/);
  assert.deepEqual(await getSavedAnswers(), [1, 1]);
  assert.equal(await page.getByText(/You answered this one before/).count(), 0);
});

// Answers both questions with "Leave it", and opens the list of the end screen.
async function openAnswerList(viewport) {
  await openSecondQuestion(viewport);
  await vote(/Leave it/);
  await nextButton().click();
  await page.getByText("You hit 10 people.").waitFor();
  await page.getByText("All your answers").click();
}

for (const viewport of [LAPTOP, PHONE]) {
  test(`"Play it again" opens a question from the end screen, and the end has the new answer, on ${viewport.width}px`, async () => {
    await openAnswerList(viewport);
    await card("Play it again: First question?").click();
    await waitForFocus("First question?");
    assert.match(await card(/Leave it/).innerText(), /Last pick/i);
    await page.waitForTimeout(DOUBLE_CLICK_MS);
    await vote(/Pull it/);
    assert.match(await nextButton().innerText(), /See your verdict/);
    await nextButton().click();
    await page.getByText("You hit 6 people.").waitFor();
    assert.deepEqual(await getSavedAnswers(), [1, 0]);
  });
}

test("the player leaves such a question without a new pick, also with a double click", async () => {
  await openAnswerList();
  await card("Play it again: Second question?").dblclick();
  await waitForFocus("Second question?");
  await page.waitForTimeout(300);
  assert.equal(await page.getByText("Your pick", { exact: true }).count(), 0);
  await card("Back to your verdict").click();
  await page.getByText("You hit 10 people.").waitFor();
  assert.deepEqual(await getSavedAnswers(), [0, 0]);
});

test("the second click of a double click on such a button picks no answer", async () => {
  await openAnswerList();
  // The moment the question is there, a click hits an answer.
  await page.evaluate(() => {
    new MutationObserver((changes, observer) => {
      const answer = [...document.querySelectorAll("main button")].find((button) =>
        button.innerText.includes("Pull it"),
      );
      if (answer) {
        observer.disconnect();
        answer.click();
      }
    }).observe(document.querySelector("main"), { childList: true, subtree: true });
  });
  await card("Play it again: First question?").click();
  await waitForFocus("First question?");
  await page.waitForTimeout(300);
  assert.equal(await page.getByText("Your pick", { exact: true }).count(), 0);
  assert.deepEqual(await getSavedAnswers(), [0, 0]);
});

test("the built game has no button that skips to the end", async () => {
  await openPage("/play");
  await card(/Pull it/).waitFor();
  assert.equal(await page.getByText("Skip to the end").count(), 0);
});
