// The dolls on the Play page and the pictures that they show, for the tests of the faces. An import of this file
// starts the game for the tests of that file, with a database in memory.
import assert from "node:assert/strict";
import { after, before } from "node:test";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  waitForPictures,
} from "../../scripts/start-game.js";
import { waitForDrive } from "../helpers/steps.js";

const LAPTOP = { viewport: { width: 1280, height: 800 } };
export const PASSENGERS = { label: "2 passengers", people: 2 };
// After the first hit, all the others have changed their face after this long.
export const ALL_CHANGED_MS = 400;

let browser;
let origin;
export let dilemma;

before(async () => {
  ({ browser, origin } = await startGame());
  dilemma = await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
});

after(stopGame);

// A new player on the dilemma, with every picture there. top, bottom: what stands on each track, as
// { label, people }.
export async function openPlayPage(options) {
  const page = await startPlayPage(options);
  await waitForPictures(page);
  return page;
}

// The same, but the pictures may still load. prepare changes the page before it opens.
export async function startPlayPage({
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

export function getPictures(page, side) {
  return page.evaluate(getPicturesInPage, side);
}

// The face that every doll on each track shows now, or every face, if they differ.
export async function getFaces(page) {
  const [top, bottom] = [await getPictures(page, "top"), await getPictures(page, "bottom")];
  return { top: [...new Set(top)].join(", "), bottom: [...new Set(bottom)].join(", ") };
}

export async function waitForFrame(page) {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

// Waits until no face changes, no hands go up or down, and nobody breathes out.
export async function waitForFaces(page) {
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

export const CALM = { top: "calm", bottom: "calm" };

// Notes the pictures of the dolls on a side in every frame, as one line for each change.
export async function recordPictures(page, side) {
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

// The dolls of a row change from one face to another, the first one first. seen: see recordPictures.
export function assertRowChange(seen, from, to) {
  assert.deepEqual(seen[0], Array(5).fill(from));
  assert.deepEqual(seen.at(-1), Array(5).fill(to));
  assert.ok(seen.length > 2, "all of them change in one frame");
  for (const faces of seen) {
    const changed = faces.filter((face) => face === to).length;
    assert.deepEqual(faces, [...Array(changed).fill(to), ...Array(5 - changed).fill(from)]);
  }
}

// Votes, stops the drive, and returns when the tram hits the first doll or thing.
export async function voteAndFindHit(page, side) {
  await page.getByRole("button", { name: ANSWERS[side] }).click();
  await waitForDrive(page);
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

export async function getFacesAt(page, ms) {
  await page.evaluate((ms) => window.drive.forEach((a) => (a.currentTime = ms)), ms);
  return getFaces(page);
}
