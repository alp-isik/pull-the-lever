// Check the tied people of the built game in Chrome: each person, baby and dog on a track lies on the
// back across the rails, tied up, the head at the far rail, the body between the rails and the soles
// over the near one. The player at the lever, the passengers and the things are not tied. They fidget
// when they are calm and wriggle when they are scared, each in its own rhythm, and from the vote on
// harder and harder until the tram hits them. With reduced motion nobody moves. It uses a database in
// memory.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  OTHER_SIDE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  waitForPictures,
} from "../start-game.js";
import { addMeasures } from "./hit-measures.js";

const SCREENS = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
];
// Who is on a track, and how many of them are tied there.
const CASTS = [
  ["1 person", 1, 1],
  ["5 people", 5, 5],
  ["Family of 5", 5, 5],
  ["Your grandma", 1, 1],
  ["1 baby", 1, 1],
  ["Your dog", 1, 1],
  ["You", 1, 0],
  ["Your ex's car", 1, 0],
  ["Bag of money", 1, 0],
  ["2 passengers", 2, 0],
];
// How far the two rails are above and below the middle of their track, in scene units.
const RAIL = 22;
// The soles are this far below the near rail, so the legs lie over it and not past the sleepers.
const SOLES_PAST_RAIL = { least: 6, most: 22 };
// The ankles and the chest of a doll are at these shares of its length in the picture, from the soles.
const ANKLES = 0.2;
const CHEST = 0.5;
// How far a doll may be off its place in the row, in scene units.
const MAX_OFF_PLACE = 2;
// The most that a doll turns to one side, in degrees.
const MAX_TURN = 18;

let browser;
let origin;
let firstDilemma;

before(async () => {
  ({ browser, origin } = await startGame());
  const track = toTrack(FIVE_PEOPLE);
  firstDilemma = await createDilemma("First?", track, track);
  await createDilemma("Second?", track, track);
});

after(stopGame);

async function openPlayPage({
  top = FIVE_PEOPLE,
  bottom = FIVE_PEOPLE,
  screen = SCREENS[1],
  reducedMotion,
} = {}) {
  await updateDilemma(firstDilemma.id, "First?", toTrack(top), toTrack(bottom));
  const context = await browser.newContext({ viewport: screen, reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  // The votes of all the tests would go over the limit of 60 a minute.
  await page.route("**/votes", () => {});
  await page.goto(`${origin}/play`);
  await page.getByRole("button", { name: ANSWERS.top }).waitFor();
  await waitForPictures(page);
  await page.evaluate(addMeasures);
  return page;
}

function getAnswer(page, side) {
  return page.getByRole("button", { name: ANSWERS[side] });
}

async function voteAndPause(page, side) {
  await getAnswer(page, side).click();
  await page.waitForFunction(() =>
    document.getAnimations().some((a) => a.effect.target.matches(".scene-tram-move")),
  );
  await page.evaluate(() => window.scene.pause());
  return page.evaluate((side) => window.scene.getFlightTimes(side).map(({ start }) => start), side);
}

// Where each tied doll lies, next to the middle of its track: its head, chest, ankles and soles (down
// is over 0), how far it is from its place in the row, and if its pictures are the tied ones.
async function measureTied(page, side) {
  const dolls = await page.evaluate((side) => {
    const { scene } = window;
    const stage = scene.getBox(document.querySelector(".scene-stage"));
    const trackY = stage.top + { top: 315, bottom: 485 }[side];
    const tied = document.querySelectorAll(`.scene-round .scene-tied [data-side="${side}"]`);
    return scene.getDolls(side).map((doll) => ({
      name: doll.name,
      count: tied.length,
      x: doll.x,
      middle: doll.y - trackY,
      length: doll.length,
    }));
  }, side);
  const rowMiddle = dolls.reduce((sum, { x }) => sum + x, 0) / dolls.length;
  return dolls.map(({ name, count, x, middle, length }, index) => ({
    name,
    count,
    offPlace: x - rowMiddle - (index - (dolls.length - 1) / 2) * 83,
    head: middle - length / 2,
    chest: middle + length * (0.5 - CHEST),
    ankles: middle + length * (0.5 - ANKLES),
    soles: middle + length / 2,
  }));
}

for (const screen of SCREENS) {
  for (const [label, people, tiedCount] of CASTS) {
    test(`"${label}": ${tiedCount} tied up across the rails, ${screen.width} px wide`, async () => {
      // With reduced motion they lie still.
      const page = await openPlayPage({
        bottom: { label, people },
        screen,
        reducedMotion: "reduce",
      });
      for (const [side, count] of [
        ["top", 5],
        ["bottom", tiedCount],
      ]) {
        const shown = await page.evaluate(
          (side) => window.scene.getShownBoxes(`.scene-round .scene-tied [data-side="${side}"]`),
          side,
        );
        assert.equal(shown.length, count, `the ${side} track`);
        if (count === 0) {
          continue;
        }
        for (const doll of await measureTied(page, side)) {
          const place = `${doll.name} on the ${side} track: ${JSON.stringify(doll)}`;
          assert.match(doll.name, /^tied\//);
          assert.ok(doll.head < -RAIL, `the head is not over the far rail, ${place}`);
          assert.ok(Math.abs(doll.chest) <= RAIL, `the chest is not between the rails, ${place}`);
          assert.ok(
            Math.abs(doll.ankles) <= RAIL,
            `the ankles are not between the rails, ${place}`,
          );
          const past = doll.soles - RAIL;
          assert.ok(
            past > SOLES_PAST_RAIL.least && past < SOLES_PAST_RAIL.most,
            `the soles are ${past.toFixed(0)} units past the near rail, ${place}`,
          );
          assert.ok(Math.abs(doll.offPlace) < MAX_OFF_PLACE, `not in its place, ${place}`);
        }
      }
      // Nothing else shows a tied picture.
      const untiedWithRope = await page
        .locator('.scene-round image[href*="/tied/"]')
        .evaluateAll((images) => images.filter((image) => !image.closest(".scene-item")).length);
      assert.equal(untiedWithRope, 0);
      await page.context().close();
    });
  }
}

// How far each tied doll on a track turns at each of these moments, in degrees, for frames in a row.
// times: in a paused drive (ms), or null for every frame of the next seconds.
async function getTurns(page, side, times, seconds = 0) {
  return page.evaluate(
    async ([side, times, seconds]) => {
      const dolls = [
        ...document.querySelectorAll(`.scene-round .scene-tied [data-side="${side}"]`),
      ].sort((a, b) => a.dataset.index - b.dataset.index);
      // Where the top of the head goes from the feet: it counts a turn and a twist.
      const getTurn = (doll) => {
        const image = doll.querySelector("image");
        const [base, own] = [doll.parentNode, image].map((element) =>
          DOMMatrix.fromMatrix(element.getScreenCTM()),
        );
        const { c, d } = base.inverse().multiply(own);
        return (Math.atan2(-c, d) * 180) / Math.PI;
      };
      if (times) {
        return times.map((ms) => {
          window.scene.showTime(ms);
          return dolls.map(getTurn);
        });
      }
      const frames = [];
      const end = performance.now() + seconds * 1000;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        frames.push(dolls.map(getTurn));
      }
      return frames;
    },
    [side, times, seconds],
  );
}

// The furthest that each doll turns in these frames.
function getFurthest(frames) {
  return frames[0].map((_, index) => Math.max(...frames.map((turns) => Math.abs(turns[index]))));
}

// True when two dolls turn in the same way in nearly every frame.
function areInStep(frames, a, b) {
  const apart = frames.filter((turns) => Math.abs(turns[a] - turns[b]) > 1).length;
  return apart < frames.length * 0.3;
}

test("calm people fidget a little now and then, and scared ones wriggle a lot", async () => {
  const page = await openPlayPage();
  const calm = await getTurns(page, "top", null, 8);
  assert.ok(Math.max(...getFurthest(calm)) < 3, "a calm doll turns too far");
  assert.ok(Math.min(...getFurthest(calm)) > 0.5, "a calm doll never moves");
  const still = calm.flat().filter((turn) => Math.abs(turn) < 0.05).length;
  assert.ok(still > calm.flat().length * 0.6, "the calm dolls never rest");

  await getAnswer(page, "top").hover();
  await page.waitForTimeout(300);
  const scared = await getTurns(page, "top", null, 2.5);
  const furthest = getFurthest(scared);
  assert.ok(Math.min(...furthest) > 4, `the scared dolls turn ${furthest}`);
  assert.ok(Math.max(...furthest) < MAX_TURN, `the scared dolls turn ${furthest}`);
  for (let index = 1; index < 5; index++) {
    assert.ok(!areInStep(scared, index - 1, index), `doll ${index} moves as the next one`);
  }
  const others = getFurthest(await getTurns(page, "bottom", null, 0.5));
  assert.ok(Math.max(...others) < 3, "the dolls on the other track wriggle too");

  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  const relieved = getFurthest(await getTurns(page, "top", null, 1));
  assert.ok(Math.max(...relieved) < 3, `the relieved dolls turn ${relieved}`);
  await page.context().close();
});

for (const side of ["top", "bottom"]) {
  for (const cast of [FIVE_PEOPLE, { label: "1 baby", people: 1 }]) {
    test(`"${cast.label}" on the ${side} track wriggle harder until the hit, then no more`, async () => {
      const page = await openPlayPage({ [side]: cast });
      const hitTimes = await voteAndPause(page, side);
      const frames = (from, to) =>
        Array.from({ length: Math.ceil((to - from) / 16) }, (_, index) => from + index * 16);
      for (const [index, hitMs] of hitTimes.entries()) {
        const getMost = async (from, to) =>
          getFurthest(await getTurns(page, side, frames(from * hitMs, to * hitMs)))[index];
        const early = await getMost(0.15, 0.4);
        const late = await getMost(0.75, 1);
        assert.ok(early > 3, `doll ${index + 1} turns only ${early} degrees after the vote`);
        assert.ok(late > early, `doll ${index + 1}: ${early} degrees, then ${late}`);
        assert.ok(late < MAX_TURN, `doll ${index + 1} turns ${late} degrees`);
        // Only the flight moves it now: without it, the doll lies as it did at the start.
        const areAtRest = await page.evaluate(
          ([side, index, hitMs]) => {
            window.scene.showTime(hitMs + 5);
            const doll = document.querySelector(
              `.scene-round .scene-tied [data-side="${side}"][data-index="${index}"]`,
            );
            return [".scene-fidget", ".scene-lean", ".scene-twist"].map(
              (part) =>
                new DOMMatrix(getComputedStyle(doll.querySelector(part)).transform).isIdentity,
            );
          },
          [side, index, hitMs],
        );
        assert.deepEqual(areAtRest, [true, true, true]);
      }
      await page.context().close();
    });
  }
}

test("with reduced motion nobody wriggles, and the dead and the others are still tied", async () => {
  for (const side of ["top", "bottom"]) {
    const page = await openPlayPage({ reducedMotion: "reduce" });
    await getAnswer(page, side).hover();
    const turns = getFurthest(await getTurns(page, side, null, 1));
    assert.equal(Math.max(...turns), 0);
    await page.evaluate(() => {
      const parts = document.querySelectorAll(".scene-fidget, .scene-lean, .scene-twist");
      window.moves = 0;
      (function look() {
        const isStill = [...parts].every((part) => getComputedStyle(part).transform === "none");
        window.moves += isStill ? 0 : 1;
        requestAnimationFrame(look);
      })();
    });
    await getAnswer(page, side).click();
    await page.waitForFunction(
      () => window.scene.getShownBoxes(".scene-round .scene-dead").length === 5,
    );
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => window.moves), 0);
    const getNames = (dolls) => dolls.map(({ name }) => name.split("/")[0]);
    const [dead, others] = await page.evaluate(
      ([side, otherSide]) => [
        window.scene.getDeadDolls(side),
        window.scene.getDolls(otherSide).filter(({ opacity }) => opacity === 1),
      ],
      [side, OTHER_SIDE[side]],
    );
    assert.deepEqual(getNames(dead), Array(5).fill("tied"));
    assert.deepEqual(getNames(others), Array(5).fill("tied"));
    await page.context().close();
  }
});
