// Check the tied people of the built game in Chrome: each person, baby and dog on a track lies on the
// back across the rails, tied up, the head at the far rail, the body between the rails and the soles
// over the near one. The player at the lever, the passengers and the things are not tied. Calm, they try
// again and again to get loose, with a rest after each try. Scared, they wriggle much more and never rest,
// each in its own rhythm, and from the vote on harder and harder until the tram hits them. With reduced
// motion nobody moves. The dead keep their rope. It uses a database in memory.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getTrackY } from "../client/src/components/scene/geometry.js";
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
} from "../scripts/start-game.js";
import { addMeasures } from "./helpers/scene-measures.js";
import { LAPTOP, PHONE } from "./helpers/screens.js";
import { getAnswer, waitForDrive } from "./helpers/steps.js";

const SCREENS = [PHONE, LAPTOP];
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
// The dolls of a row lie this far apart, in scene units.
const DOLL_GAP = 83;
// How far a doll may be off its place in the row, in scene units.
const MAX_OFF_PLACE = 2;
// How far a doll turns to one side, in degrees. A calm one must move enough to see it on a phone, and not
// so much that nobody can read the question.
const CALM_TURN = { least: 5, most: 8.5 };
const MOST_TURN = 25;
// A calm doll never rests longer than this, and it rests for at least this share of the time.
const LONGEST_REST_MS = 2500;
const REST_SHARE = 0.35;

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
  screen = LAPTOP,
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
  await addMeasures(page);
  return page;
}

async function voteAndPause(page, side) {
  await getAnswer(page, side).click();
  await waitForDrive(page);
  await page.evaluate(() => window.scene.pause());
  return page.evaluate((side) => window.scene.getFlightTimes(side).map(({ start }) => start), side);
}

// Where each tied doll lies, next to the middle of its track: its head, chest, ankles and soles (down
// is over 0), how far it is from its place in the row, and if its pictures are the tied ones.
async function measureTied(page, side) {
  const dolls = await page.evaluate(
    ([side, middleY]) => {
      const { scene } = window;
      const stage = scene.getBox(document.querySelector(".scene-stage"));
      const trackY = stage.top + middleY;
      const tied = document.querySelectorAll(`.scene-round .scene-tied [data-side="${side}"]`);
      return scene.getDolls(side).map((doll) => ({
        name: doll.name,
        count: tied.length,
        x: doll.x,
        middle: doll.y - trackY,
        length: doll.length,
      }));
    },
    [side, getTrackY(side)],
  );
  const rowMiddle = dolls.reduce((sum, { x }) => sum + x, 0) / dolls.length;
  return dolls.map(({ name, count, x, middle, length }, index) => ({
    name,
    count,
    offPlace: x - rowMiddle - (index - (dolls.length - 1) / 2) * DOLL_GAP,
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

// True when two dolls turn in the same way in nearly every frame. apartShare: in at least this share of the
// frames they must not.
function areInStep(frames, a, b, apartShare = 0.3) {
  const apart = frames.filter((turns) => Math.abs(turns[a] - turns[b]) > 1).length;
  return apart < frames.length * apartShare;
}

// The longest time that a doll lies still, in frames in a row. turns: of one doll.
function getLongestRest(turns) {
  let rest = 0;
  return Math.max(...turns.map((turn) => (rest = Math.abs(turn) < 0.05 ? rest + 1 : 0)));
}

for (const screen of SCREENS) {
  test(`calm people try to get loose and rest, and scared ones wriggle more, ${screen.width} px wide`, async () => {
    const page = await openPlayPage({ screen });
    const calmSeconds = 8;
    const calm = await getTurns(page, "top", null, calmSeconds);
    const calmFurthest = getFurthest(calm);
    assert.ok(Math.min(...calmFurthest) > CALM_TURN.least, `the calm dolls turn ${calmFurthest}`);
    assert.ok(Math.max(...calmFurthest) < CALM_TURN.most, `the calm dolls turn ${calmFurthest}`);
    const frameMs = (calmSeconds * 1000) / calm.length;
    for (let index = 0; index < 5; index++) {
      const turns = calm.map((frame) => frame[index]);
      const still = turns.filter((turn) => Math.abs(turn) < 0.05).length;
      assert.ok(still > turns.length * REST_SHARE, `doll ${index + 1} never rests`);
      const rest = getLongestRest(turns) * frameMs;
      assert.ok(rest < LONGEST_REST_MS, `doll ${index + 1} rests for ${rest} ms`);
    }

    await getAnswer(page, "top").hover();
    await page.waitForTimeout(300);
    const scared = await getTurns(page, "top", null, 2.5);
    const furthest = getFurthest(scared);
    for (const [index, turn] of furthest.entries()) {
      assert.ok(turn > calmFurthest[index] * 1.7, `${furthest} scared, ${calmFurthest} calm`);
    }
    assert.ok(Math.max(...furthest) < MOST_TURN, `the scared dolls turn ${furthest}`);
    for (let index = 1; index < 5; index++) {
      assert.ok(!areInStep(scared, index - 1, index), `doll ${index} moves as the next one`);
      assert.ok(!areInStep(calm, index - 1, index, 0.4), `doll ${index} tries with the next one`);
    }
    const others = getFurthest(await getTurns(page, "bottom", null, 0.5));
    assert.ok(Math.max(...others) < CALM_TURN.most, "the dolls on the other track wriggle too");

    await page.mouse.move(5, 5);
    // With the "phew" the struggle goes down to 0 in a quarter of a second (scene-people.css).
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.scene-round .scene-dolls[data-side="top"] .scene-try')].every(
        (doll) => Number(getComputedStyle(doll).getPropertyValue("--struggle")) === 0,
      ),
    );
    const relieved = getFurthest(await getTurns(page, "top", null, 1));
    assert.ok(Math.max(...relieved) < CALM_TURN.most, `the relieved dolls turn ${relieved}`);
    await page.context().close();
  });
}

for (const side of ["top", "bottom"]) {
  for (const cast of [FIVE_PEOPLE, { label: "1 baby", people: 1 }]) {
    test(`"${cast.label}" on the ${side} track wriggle harder until the hit, then no more`, async () => {
      const page = await openPlayPage({ [side]: cast });
      const hitTimes = await voteAndPause(page, side);
      const frames = (from, to) =>
        Array.from({ length: Math.ceil((to - from) / 16) }, (_, index) => from + index * 16);
      for (const [index, hitMs] of hitTimes.entries()) {
        const measure = async (from, to) => {
          const turns = await getTurns(page, side, frames(from * hitMs, to * hitMs));
          const own = turns.map((dolls) => dolls[index]);
          const steps = own.slice(1).map((turn, step) => Math.abs(turn - own[step]));
          return {
            most: getFurthest(turns)[index],
            perFrame: steps.reduce((sum, step) => sum + step, 0) / steps.length,
          };
        };
        const early = await measure(0.15, 0.45);
        const late = await measure(0.65, 0.95);
        const doll = `doll ${index + 1}: ${JSON.stringify({ early, late })}`;
        assert.ok(early.most > CALM_TURN.most, `not more than a calm one, ${doll}`);
        assert.ok(late.perFrame > early.perFrame * 1.2, `not harder toward the hit, ${doll}`);
        assert.ok(late.most < MOST_TURN, `too far, ${doll}`);
        // Only the flight moves it now: without it, the doll lies as it did at the start.
        const areAtRest = await page.evaluate(
          ([side, index, hitMs]) => {
            window.scene.showTime(hitMs + 5);
            const doll = document.querySelector(
              `.scene-round .scene-tied [data-side="${side}"][data-index="${index}"]`,
            );
            return [".scene-try", ".scene-lean", ".scene-twist"].map(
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

test("with reduced motion nobody wriggles, and the others are still tied", async () => {
  for (const side of ["top", "bottom"]) {
    const page = await openPlayPage({ reducedMotion: "reduce" });
    await getAnswer(page, side).hover();
    const turns = getFurthest(await getTurns(page, side, null, 1));
    assert.equal(Math.max(...turns), 0);
    await page.evaluate(() => {
      const parts = document.querySelectorAll(".scene-try, .scene-lean, .scene-twist");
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
