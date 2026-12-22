// The picture takes no press: buttons decide, and the picture only reacts. A mouse and a finger on anything in the scene
// give no vote, start no ride and move nothing.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  Vote,
  waitForPictures,
} from "../scripts/start-game.js";

const LAPTOP = { viewport: { width: 1280, height: 800 }, colorScheme: "light" };
const PHONE = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  colorScheme: "light",
};
const ONE_PERSON = { label: "1 person", people: 1 };
// The lever is at the right side of the picture of the player with it: this share of its width and height.
const LEVER_IN_PICTURE = [0.68, 0.7];
// What a person could take for a button, as the parts of the scene that show it.
const THINGS = {
  "the lever": ".scene-round .scene-player-frame",
  "the player": ".scene-round .scene-player-frame",
  "the trolley": '.scene-tram-view[data-view="0"] .scene-tram-picture',
  "a person on the main track": '.scene-round .scene-item[data-side="top"]',
  "the person on the side track": '.scene-round .scene-item[data-side="bottom"]',
  "the tracks": ".scene-near rect.scene-sprite",
  "the sun": ".scene-sun",
  "a plant": ".scene-plant",
};

let browser;
let origin;

before(async () => {
  ({ browser, origin } = await startGame());
  await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(ONE_PERSON));
});

after(stopGame);

async function openScene(path, device) {
  const context = await browser.newContext(device);
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(origin + path);
  await page.locator(".scene-stage").waitFor();
  await waitForPictures(page);
  await page.getByRole("button", { name: "Ride to the next city", disabled: false }).waitFor();
  return page;
}

// A point on a thing that the window shows.
async function findPoint(page, thing) {
  return page.evaluate(
    ([selector, [across, down]]) => {
      const view = document.querySelector(".scene-window").getBoundingClientRect();
      for (const part of document.querySelectorAll(selector)) {
        const box = part.getBoundingClientRect();
        const [x, y] = [box.left + box.width * across, box.top + box.height * down];
        const isInside = x > view.left && x < view.right && y > view.top && y < view.bottom;
        if (isInside && box.height > 0) {
          return { x, y };
        }
      }
      // The tracks and the trolley reach out of the window: the part of them that shows.
      const box = document.querySelector(selector).getBoundingClientRect();
      const [left, right] = [Math.max(box.left, view.left + 20), Math.min(box.right, view.right)];
      return { x: (left + right) / 2, y: box.top + box.height / 2 };
    },
    [THINGS[thing], thing === "the lever" ? LEVER_IN_PICTURE : [0.25, 0.5]],
  );
}

// What a press could change: the ride, the frame of the player, the faces, the tram and the cards.
function getState(page) {
  return page.evaluate(() => ({
    hasRider: document.querySelector(".scene-rider, .scene-door") !== null,
    isDriving: ["scene-tram", "scene-tram-move"].some(
      (part) => document.querySelector(`.${part}`).getAnimations().length > 0,
    ),
    frame: [...document.querySelectorAll(".scene-round .scene-player-frame")].findIndex(
      (frame) => getComputedStyle(frame).opacity > 0.5,
    ),
    faces: [...document.querySelectorAll(".scene-round [data-face]")].map(
      ({ dataset }) => dataset.face,
    ),
    tram: localStorage.getItem("tram"),
    mode: document.documentElement.dataset.theme,
    address: location.pathname,
    text: document.querySelector("main").innerText,
  }));
}

for (const path of ["/", "/play"]) {
  for (const [pointer, device] of [
    ["the mouse", LAPTOP],
    ["a finger", PHONE],
  ]) {
    test(`${pointer} on things in the picture does nothing, ${path}`, async () => {
      const votes = await Vote.count();
      const page = await openScene(path, device);
      const state = await getState(page);
      for (const thing of Object.keys(THINGS)) {
        const { x, y } = await findPoint(page, thing);
        const { isButton, cursor } = await page.evaluate(
          ([x, y]) => {
            const element = document.elementFromPoint(x, y);
            return {
              isButton: element.closest("button, a") !== null,
              cursor: getComputedStyle(element).cursor,
            };
          },
          [x, y],
        );
        assert.equal(isButton, false, `${thing} lies under a button`);
        assert.equal(cursor, "auto", `the mouse over ${thing} looks like over a button`);
        if (pointer === "a finger") {
          await page.touchscreen.tap(x, y);
        } else {
          await page.mouse.move(x, y);
          await page.waitForTimeout(250);
          assert.deepEqual(await getState(page), state, `the mouse on ${thing}`);
          await page.mouse.dblclick(x, y);
        }
        await page.waitForTimeout(250);
        assert.deepEqual(await getState(page), state, `a press on ${thing}`);
      }
      assert.equal(await Vote.count(), votes);
      await page.context().close();
    });
  }
}
