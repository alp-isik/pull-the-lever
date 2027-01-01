// After a derail the next question waits for the painting of another city. On a slow line the page says so, and "Rewind"
// ends the wait.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PASSENGERS } from "../../scripts/start-game.js";
import { LAPTOP, PHONE } from "../helpers/screens.js";
import { getNextButton, holdRequests } from "../helpers/steps.js";
import { getRewind, openQuestion, page, vote, waitForQuestion } from "./player.js";

const getHeading = () => page.getByRole("heading", { level: 1 }).innerText();

for (const viewport of [LAPTOP, PHONE]) {
  test(`a long wait after a derail says so, moves nothing, and a rewind ends it, on ${viewport.width}px`, async () => {
    await openQuestion({ bottom: PASSENGERS, viewport });
    const letPicturesCome = await holdRequests(page, "**/backdrops/**");
    await vote("bottom");
    const next = getNextButton(page);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    const place = await next.boundingBox();
    await next.press("Enter");
    await page.locator("main").getByText("Loading the pictures…").waitFor();
    assert.deepEqual(await next.boundingBox(), place);
    assert.equal(await getHeading(), "First?");

    await getRewind().click();
    await waitForQuestion();
    letPicturesCome();
    await page.waitForTimeout(500);
    assert.equal(await getHeading(), "First?", "the old press brings no next question");

    // The same question leads on again.
    await vote("bottom");
    await next.click();
    await page.getByRole("heading", { name: "Second?" }).waitFor();
  });
}
