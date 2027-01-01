// The button of the trolley in the header: where it is, and when it works.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS } from "../../scripts/start-game.js";
import { getAnswer, getNextButton, holdRequests } from "../helpers/steps.js";
import { getButton, getOffButton, openFrontPage, origin, page, SCREENS } from "./player.js";

const SMALLEST_BUTTON = 44;
const getAnyButton = () => page.locator('[title="Change the trolley and the city"]');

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
  await getNextButton(page).waitFor();
  assert.equal(await getOffButton().count(), 1, "at the results");
  await getNextButton(page).click();
  await page.getByText("Second?").waitFor();
  assert.equal(await getOffButton().count(), 1, "while the tram drives on");
  await getButton().waitFor();

  await page.unroute("**/votes");
  // The end screen has a photo and no trolley, and the other pages have neither.
  await getAnswer(page, "top").click();
  await getNextButton(page).click();
  await page.getByRole("button", { name: "Play again" }).waitFor();
  assert.equal(await getAnyButton().count(), 0, "at the end");
  await page.goto(`${origin}/suggest`);
  await page.getByRole("button", { name: /^Switch to/ }).waitFor();
  assert.equal(await getAnyButton().count(), 0, "on another page");
});

for (const [viewport, path] of SCREENS.flatMap((screen) => [
  [screen, "/"],
  [screen, "/play"],
])) {
  const name = `${path}, ${viewport.width} by ${viewport.height}`;
  test(`the button is in the header, big enough for a finger, and moves nothing, ${name}`, async () => {
    await openFrontPage({ viewport, path });
    await getButton().waitFor();
    // It comes up when it starts to work.
    await getButton().evaluate((button) =>
      Promise.all(button.getAnimations().map((animation) => animation.finished)),
    );
    const getBoxes = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("header a, header button")].map((part) => {
          const { left, right, top, bottom } = part.getBoundingClientRect();
          return { left, right, top, bottom };
        }),
      );
    const [logo, ...buttons] = await getBoxes();
    assert.equal(buttons.length, 3);
    [logo, ...buttons].forEach((part, index, all) => {
      assert.ok(part.left >= 0 && part.right <= viewport.width, "all of it shows");
      assert.ok(index === 0 || part.left >= all[index - 1].right, "two parts lie on each other");
    });
    const { x, y, width, height } = await getButton().boundingBox();
    // The finger may land a little above and below what shows.
    const isHit = await getButton().evaluate(
      (button, points) =>
        points.every(([x, y]) => button.contains(document.elementFromPoint(x, y))),
      [-1, 1].map((side) => [
        x + width / 2 + side * (SMALLEST_BUTTON / 2 - 1),
        y + height / 2 + side * (SMALLEST_BUTTON / 2 - 1),
      ]),
    );
    assert.ok(isHit, "too small for a finger");
    if (path === "/play") {
      const before = await getBoxes();
      await page.getByRole("button", { name: ANSWERS.top }).click();
      await getOffButton().waitFor();
      // The button itself is pressed down.
      assert.deepEqual(
        (await getBoxes()).map(({ left, right }) => [left, right]),
        before.map(({ left, right }) => [left, right]),
      );
    }
  });
}
