// The way back to an earlier question, with "Play it again" on the end screen, and the line with the number of a question.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vote } from "../../scripts/start-game.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "../helpers/screens.js";
import { holdRequests, waitForMood } from "../helpers/steps.js";
import { card, openPage, origin, page, waitForFocus } from "./player.js";

const nextButton = () => card(/Next dilemma|See your verdict/);
const lastPick = () => page.getByText("Last pick");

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

test("an open question has no button but its answers, and the line with its number stays in place in the middle", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE, PHONE_ON_ITS_SIDE]) {
    const size = `${viewport.width}px`;
    await openPage("/play", viewport);
    const getPlaces = async () => {
      const line = await page.locator("main p", { hasText: /Dilemma \d of 2$/ }).boundingBox();
      const scene = await page.locator(".scene-box").boundingBox();
      return [line, scene];
    };
    const places = await getPlaces();
    const [line, scene] = places;
    const offCenter = line.x + line.width / 2 - (scene.x + scene.width / 2);
    assert.ok(Math.abs(offCenter) <= 1, size);
    await vote(/Leave it/);
    await nextButton().click();
    await waitForFocus("Second question?");
    await page.waitForTimeout(300);
    assert.deepEqual(await getPlaces(), places, size);
    assert.equal(await page.locator("main button").count(), 2, size);
    await page.context().close();
  }
});

test("a vote that failed on the way does not come back as an old answer", async () => {
  await openSecondQuestion();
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
  assert.equal(await lastPick().count(), 0);
  await vote(/Pull it/);
  assert.deepEqual(await getSavedAnswers(), [0, 1]);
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
    await vote(/Pull it/);
    assert.match(await nextButton().innerText(), /See your verdict/);
    await nextButton().click();
    await page.getByText("You hit 6 people.").waitFor();
    assert.deepEqual(await getSavedAnswers(), [1, 0]);
    assert.equal(await Vote.count(), 2);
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

test("after a rewind of such a question, the player still leaves it without a new pick", async () => {
  await openAnswerList();
  await card("Play it again: First question?").click();
  await waitForFocus("First question?");
  await vote(/Pull it/);
  await card(/Rewind/).click();
  await card("Back to your verdict").click();
  await page.getByText("You hit 6 people.").waitFor();
  assert.deepEqual(await getSavedAnswers(), [1, 0]);
});

test("the second click of a double click on such a button picks no answer", async () => {
  await openAnswerList();
  // The moment the question is there, the second click hits an answer.
  await page.evaluate(() => {
    let firstClick;
    window.addEventListener("click", (event) => (firstClick ??= event), true);
    new MutationObserver((changes, observer) => {
      const answer = [...document.querySelectorAll("main button")].find((button) =>
        button.innerText.includes("Pull it"),
      );
      if (answer) {
        observer.disconnect();
        const { clientX, clientY } = firstClick;
        const secondClick = { bubbles: true, cancelable: true, detail: 2, clientX, clientY };
        answer.dispatchEvent(new MouseEvent("click", secondClick));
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

test("a new game starts also when an earlier question still loads its pictures, and that one does not open any more", async () => {
  await openAnswerList();
  // After a reload the browser has no scene, so the question waits for its painting.
  await page.context().route("**/backdrops/**", (route) => route.abort());
  await page.reload();
  await page.getByText("You hit 10 people.").waitFor();
  await page.context().unroute("**/backdrops/**");
  const letPicturesCome = await holdRequests(page, "**/backdrops/**");
  await page.getByText("All your answers").click();
  await card("Play it again: Second question?").click();
  // A long wait says so.
  await page.getByText("Loading…", { exact: true }).waitFor();
  await card("Play again").click();
  await card("Delete and play again").click();
  await page.waitForResponse((response) => response.request().method() === "DELETE");
  // The answers are gone, so it is not "Deleting…" any more.
  await card("Loading the pictures…").waitFor();
  await letPicturesCome();
  await waitForFocus("First question?");
  await page.waitForTimeout(300);
  assert.equal(await page.getByRole("heading").innerText(), "First question?");
  assert.equal(await lastPick().count(), 0);
});

test("after a reload of the end screen, the people of a question get scared only when those pictures are there", async () => {
  await openAnswerList();
  const letPicturesCome = await holdRequests(page, "**/scared-*");
  await page.reload();
  await page.getByText("You hit 10 people.").waitFor();
  await page.getByText("All your answers").click();
  await card("Play it again: First question?").click();
  await waitForFocus("First question?");
  await card(/Leave it/).hover();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.scene-round .scene-dolls[data-face="scared"]').count(), 0);
  await letPicturesCome();
  await waitForMood(page, "top", "scared");
});
