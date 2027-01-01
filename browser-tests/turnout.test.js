// Check the turnout of the built game in Chrome: its switch blades lie for the main track before the
// vote and after "Leave it", and turn to the lower track together with the lever after "Pull it", before
// the tram sets off. So the tram always has both rails under it, all the way along its route, and the
// open blade leaves a gap on the other track. It uses a database in memory.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  BLADE_LENGTH,
  BLADES,
  getTrackY,
  TURNOUT,
} from "../client/src/components/scene/geometry.js";
import { STAGINGS } from "../client/src/components/scene/stagings.js";
import {
  createDilemma,
  FIVE_PEOPLE,
  PASSENGERS,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  waitForPictures,
  YOU,
} from "../scripts/start-game.js";
import { addMeasures } from "./helpers/scene-measures.js";
import { LAPTOP, PHONE } from "./helpers/screens.js";
import { getAnswer, waitForDrive } from "./helpers/steps.js";

const SCREENS = [PHONE, LAPTOP];
// What a pull can hit: people, the player at the lever, and the passengers of a tram that derails.
const PULLS = [FIVE_PEOPLE, YOU, PASSENGERS];
// The middle of the top of each rail is this far from the middle of the track, in scene units.
const RAILS = [-21.5, 22];
// A rail may lie this far off the tram's way.
const MAX_OFF_WAY = 3;
// The open blade stands away from its rail: the track that is not set misses a rail there for at least
// this long. Where the lower track has just left the main track, the stock rail of the other track is
// still under the wheel.
const LEAST_GAP = 10;
// The tips of the blades move at least a third of the width of a track. A real blade moves a tenth.
const TRACK_WIDTH = 44;
// Where the near rail of the lower track crosses the near rail of the main track (the frog), the main
// track has a gap for the wheels, as on a real turnout. The test does not look there.
const FROG_X = [822, 835];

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
  bottom = FIVE_PEOPLE,
  screen = LAPTOP,
  reducedMotion,
  path = "/play",
} = {}) {
  await updateDilemma(firstDilemma.id, "First?", toTrack(FIVE_PEOPLE), toTrack(bottom));
  const context = await browser.newContext({ viewport: screen, reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(`${origin}${path}`);
  await page.locator(".scene-stage").waitFor();
  await waitForPictures(page);
  await addMeasures(page);
  return page;
}

// The points of a route on the turnout, one for each unit, with the way to the side.
function getWay(side) {
  const points = [];
  const { points: route } = STAGINGS.wide.routes[side];
  for (let index = 1; index < route.length; index++) {
    const [[x0, y0], [x1, y1]] = [route[index - 1], route[index]];
    const length = Math.hypot(x1 - x0, y1 - y0);
    const [dx, dy] = [(x1 - x0) / length, (y1 - y0) / length];
    for (let step = 0; step < length; step++) {
      points.push({ x: x0 + dx * step, y: y0 + dy * step, dx, dy });
    }
  }
  return points.filter(
    ({ x }) =>
      x > TURNOUT.left + 2 &&
      x < TURNOUT.right - 2 &&
      !(side === "top" && x > FROG_X[0] && x < FROG_X[1]),
  );
}

const WAYS = { top: getWay("top"), bottom: getWay("bottom") };

// Runs in the page. Paints the pictures of a turnout that show now, and returns for how many units of each
// way a rail is missing. place: the group of its tile.
function findGaps({ place, ways, rails, maxOffWay, left, top, size }) {
  const scale = 2;
  const canvas = new OffscreenCanvas(size * scale, size * scale);
  const context = canvas.getContext("2d");
  context.scale(scale, scale);
  context.translate(-left, -top);
  // A blade is turned: each picture is drawn with its place in the tile's group.
  const group = document.querySelector(place);
  const toGroup = group.getCTM().inverse();
  for (const image of group.querySelectorAll("image")) {
    if (getComputedStyle(image).opacity > 0.5) {
      const [x, y, width, height] = ["x", "y", "width", "height"].map((name) =>
        Number(image.getAttribute(name)),
      );
      const { a, b, c, d, e, f } = toGroup.multiply(image.getCTM());
      context.save();
      context.transform(a, b, c, d, e, f);
      context.drawImage(image, x, y, width, height);
      context.restore();
    }
  }
  const { data, width } = context.getImageData(0, 0, canvas.width, canvas.height);
  // The top of a rail is a light gray. The stones are brown, and the sleepers are orange.
  const isSteel = (x, y) => {
    const i = (Math.round((y - top) * scale) * width + Math.round((x - left) * scale)) * 4;
    const colors = data.subarray(i, i + 3);
    return Math.min(...colors) > 175 && Math.max(...colors) - Math.min(...colors) < 40;
  };
  const hasRail = ({ x, y, dx, dy }, rail) => {
    for (let off = rail - maxOffWay; off <= rail + maxOffWay; off += 0.5) {
      if (isSteel(x - dy * off, y + dx * off)) {
        return true;
      }
    }
    return false;
  };
  return Object.fromEntries(
    Object.entries(ways).map(([side, way]) => [
      side,
      way.filter((point) => !rails.every((rail) => hasRail(point, rail))).length,
    ]),
  );
}

// The track that the turnout is set to: "top" or "bottom", when that one is whole and the other one has
// a gap. Anything else comes back as the gaps.
async function getSetTrack(page, place = ".scene-tracks-now") {
  const gaps = await page.evaluate(findGaps, {
    place,
    ways: WAYS,
    rails: RAILS,
    maxOffWay: MAX_OFF_WAY,
    left: TURNOUT.left,
    top: getTrackY("top") - 60,
    size: TURNOUT.right - TURNOUT.left,
  });
  // The joint at the heel of a blade is a thin dark line: one or two units of the way.
  const MAX_JOINTS = 8;
  if (gaps.top <= MAX_JOINTS && gaps.bottom >= LEAST_GAP) {
    return "top";
  }
  if (gaps.bottom <= MAX_JOINTS && gaps.top >= LEAST_GAP) {
    return "bottom";
  }
  return gaps;
}

// Where the tip of each blade is in the tile now: the point one blade length before its heel.
function getTips(page) {
  return page.evaluate((length) => {
    const tile = document.querySelector(".scene-tracks-now");
    const toTile = tile.getCTM().inverse();
    return [...tile.querySelectorAll(".scene-blade")].map((blade) => {
      const tip = new DOMPoint(-length, 0).matrixTransform(toTile.multiply(blade.getCTM()));
      return [tip.x, tip.y];
    });
  }, BLADE_LENGTH);
}

for (const screen of SCREENS) {
  for (const bottom of PULLS) {
    test(`"Pull it" with "${bottom.label}": the blades turn with the lever, ${screen.width} px wide`, async () => {
      const page = await openPlayPage({ bottom, screen });
      assert.equal(await getSetTrack(page), "top");
      const tipsBefore = await getTips(page);
      await getAnswer(page, "bottom").hover();
      assert.equal(await getSetTrack(page), "top");
      await getAnswer(page, "bottom").click();
      await waitForDrive(page);
      const { leverEnd, tramStart } = await page.evaluate(() => {
        window.scene.pause();
        const find = (selector) =>
          document
            .getAnimations()
            // Not the transition of the arm that leaned when the player pointed.
            .find(
              (motion) =>
                !(motion instanceof CSSTransition) && motion.effect.target.matches(selector),
            );
        const lever = find(".scene-round .scene-lever-arm, .scene-round .scene-player-frame");
        return {
          leverEnd: lever.effect.getComputedTiming().endTime,
          tramStart: find(".scene-tram-move").effect.getTiming().delay,
        };
      });
      assert.ok(leverEnd <= tramStart, `${leverEnd} <= ${tramStart}`);
      const getAt = async (ms) => {
        await page.evaluate((ms) => window.scene.showTime(ms), ms);
        return getSetTrack(page);
      };
      assert.equal(await getAt(0), "top");
      assert.equal(await getAt(leverEnd), "bottom");
      const tipsAfter = await getTips(page);
      // On the way, each blade stands away from both of its rails: the turnout is set for no track. The lever is slow at
      // first.
      await getAt(leverEnd * 0.7);
      for (const [index, [x, y]] of (await getTips(page)).entries()) {
        for (const [endX, endY] of [tipsBefore[index], tipsAfter[index]]) {
          assert.ok(Math.hypot(x - endX, y - endY) >= TRACK_WIDTH / 9, BLADES[index].name);
        }
      }
      for (const ms of [tramStart, tramStart + 400, tramStart + 800, 60_000]) {
        assert.equal(await getAt(ms), "bottom", `${ms} ms`);
      }
      await page.context().close();
    });
  }

  test(`the tips of the blades move a third of the width of a track, ${screen.width} px wide`, async () => {
    const page = await openPlayPage({ screen, reducedMotion: "reduce" });
    const before = await getTips(page);
    await getAnswer(page, "bottom").click();
    await waitForDrive(page);
    const after = await getTips(page);
    assert.equal(before.length, BLADES.length);
    for (const [index, [x, y]] of before.entries()) {
      const [afterX, afterY] = after[index];
      // Both blades move up, toward the far rail.
      assert.ok(afterY < y, `${BLADES[index].name}: ${y} to ${afterY}`);
      assert.ok(Math.hypot(afterX - x, afterY - y) >= TRACK_WIDTH / 3, `${BLADES[index].name}`);
    }
    await page.context().close();
  });
}

test('"Leave it": the blades never move', async () => {
  const page = await openPlayPage();
  await getAnswer(page, "top").click();
  await waitForDrive(page);
  await page.evaluate(() => window.scene.pause());
  for (const ms of [0, 200, 400, 1000, 60_000]) {
    await page.evaluate((ms) => window.scene.showTime(ms), ms);
    assert.equal(await getSetTrack(page), "top", `${ms} ms`);
  }
  await page.context().close();
});

for (const side of ["top", "bottom"]) {
  test(`with reduced motion the blades are in their place at once, ${side}`, async () => {
    const page = await openPlayPage({ reducedMotion: "reduce" });
    assert.equal(await getSetTrack(page), "top");
    await getAnswer(page, side).click();
    // The first frame after the click.
    await waitForDrive(page);
    assert.equal(await getSetTrack(page), side);
    await page.context().close();
  });

  test(`the turnout of the tile before stays as the round ended, ${side}`, async () => {
    const page = await openPlayPage({ reducedMotion: "reduce" });
    await getAnswer(page, side).click();
    await page.getByRole("button", { name: "Next dilemma" }).click();
    await page.locator(".scene-tracks-before").waitFor();
    await waitForPictures(page);
    assert.equal(await getSetTrack(page, ".scene-tracks-before"), side);
    assert.equal(await getSetTrack(page), "top");
    await page.context().close();
  });
}

test("a vote that fails turns the blades back", async () => {
  const page = await openPlayPage();
  let fail;
  const hasFailed = new Promise((resolve) => {
    fail = resolve;
  });
  await page.route("**/votes", async (route) => {
    await hasFailed;
    await route.abort();
  });
  await getAnswer(page, "bottom").click();
  // The lever waits for the last pictures, and the blades turn with it in 400 ms.
  await waitForDrive(page);
  await page.waitForTimeout(450);
  assert.equal(await getSetTrack(page), "bottom");
  fail();
  await page.locator("main").getByText("Couldn't reach the server.").waitFor();
  await page.waitForTimeout(450);
  assert.equal(await getSetTrack(page), "top");
  await page.context().close();
});

test("on the front page the blades lie for the main track", async () => {
  const page = await openPlayPage({ path: "/" });
  assert.equal(await getSetTrack(page), "top");
  await page.context().close();
});
