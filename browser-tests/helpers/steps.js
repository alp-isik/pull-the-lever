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

// Waits until the tram stands at the next question, and the player who rode along is at the lever. The answers work
// before that.
export function waitForArrival(page) {
  return page.waitForFunction(() => {
    const drive = document.querySelector(".scene-tram-move").getAnimations();
    const isStanding = drive.every(({ playState }) => playState === "finished");
    return isStanding && !document.querySelector(".scene-rider");
  });
}

// What the people on the two tracks do now: ["calm", "scared"] and so on, the main track first.
export function getMoods(page) {
  return page
    .locator(".scene-round .scene-dolls")
    .evaluateAll((groups) => groups.map(({ dataset }) => dataset.face));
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
