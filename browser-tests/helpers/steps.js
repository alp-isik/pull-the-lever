// What a player does on the Play page, and what a test waits for there.
import { ANSWERS } from "../../scripts/start-game.js";

// side: "top" for "Leave it", "bottom" for "Pull it".
export function getAnswer(page, side) {
  return page.getByRole("button", { name: ANSWERS[side] });
}

// Waits until the tram sets off after a vote. A tram that hops under the mouse (scene.css) does not count.
export function waitForDrive(page) {
  return page.waitForFunction(() =>
    document
      .getAnimations()
      .some(
        (animation) =>
          !(animation instanceof CSSAnimation) &&
          animation.effect.target.matches(".scene-tram-move"),
      ),
  );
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
