// What a player does on the Play page, and what a test waits for there.
import { ANSWERS } from "../../scripts/start-game.js";

// side: "top" for "Leave it", "bottom" for "Pull it".
export function getAnswer(page, side) {
  return page.getByRole("button", { name: ANSWERS[side] });
}

// Waits until the tram sets off after a vote.
export function waitForDrive(page) {
  return page.waitForFunction(() =>
    document.getAnimations().some(({ effect }) => effect.target.matches(".scene-tram-move")),
  );
}

// The button under the result: on to the next question, or to the end.
export function getNextButton(page) {
  return page.getByRole("button", { name: /Next dilemma|See your verdict/ });
}

// Votes and stops the drive, so window.scene.showTime can move it (scene-measures.js).
export async function voteAndPause(page, side) {
  await getAnswer(page, side).click();
  await waitForDrive(page);
  await page.evaluate(() => window.scene.pause());
}

export const getSavedTram = (page) => page.evaluate(() => localStorage.getItem("tram"));

// The storageState of a browser context for a player who was here before. saved: what the browser kept, such as
// { tram: "oslo" }.
export function getSavedState(origin, saved) {
  const localStorage = Object.entries(saved).map(([name, value]) => ({ name, value }));
  return { cookies: [], origins: [{ origin, localStorage }] };
}

// Waits until the tram stands at the next question, after a click on the button for it. The answers work before that.
export async function waitForArrival(page) {
  // The round before is in the scene from the start of the way on.
  await page.locator(".scene-round-before").first().waitFor({ state: "attached" });
  await page.waitForFunction(() => {
    const drive = document.querySelector(".scene-tram-move").getAnimations();
    return drive.every(({ playState }) => playState === "finished");
  });
}

export function waitForMood(page, side, mood) {
  return page
    .locator(`.scene-round .scene-dolls[data-side="${side}"][data-face="${mood}"]`)
    .waitFor({ state: "attached" });
}

// Holds back every request to an address, until the test calls the function that comes back.
export async function holdRequests(page, address) {
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await page.route(address, async (route) => {
    await isFree;
    await route.continue();
  });
  return letGo;
}
