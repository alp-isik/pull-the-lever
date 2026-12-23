// The times and the way of the ride in the tram (client/src/components/scene/ride/).
import { describe, expect, test } from "vitest";
import sizes from "../src/assets/scene/sizes.json" with { type: "json" };
import { SCENE_HEIGHT } from "../src/components/scene/geometry.js";
import { getPlants } from "../src/components/scene/land/plantSpots.js";
import { getSprite } from "../src/components/scene/pictures/sprites.js";
import { DOOR, DOOR_FOOT, DOOR_SILL } from "../src/components/scene/ride/door.js";
import { getAwayPlan, getBackPlan } from "../src/components/scene/ride/ridePlan.js";
import {
  AWAY,
  BACK,
  getLeverSpot,
  getRideTimes,
  getRuns,
} from "../src/components/scene/ride/rideTimes.js";
import { getBackOutPoints, getRollInPoints } from "../src/components/scene/ride/tramMoves.js";
import { STAGINGS } from "../src/components/scene/stagings.js";
import { TRAMS } from "../src/components/scene/tram/trams.js";

// Long enough to read each joke, and short enough to click again.
const RIDE_MS = { least: 2800, most: 3200 };
// How far he may fly with one step, next to his own height of about 143 units.
const LONGEST_STEP = 80;
const MAIN_TRACK_FOOT = 361;

const isRising = (numbers) =>
  numbers.every((number, index) => index === 0 || number > numbers[index - 1]);
const isInOrder = (points, end) => {
  const times = points.map(({ at }) => at);
  return [0, ...times, end].every((at, index, all) => index === 0 || at >= all[index - 1]);
};

describe("the times", () => {
  test("each moment comes after the one before it", () => {
    const { doorIsShut, face, wave, backOut, end } = AWAY;
    const before = [AWAY.look, AWAY.run, AWAY.doorOpens, AWAY.hop, AWAY.inside];
    expect(isRising([...before, doorIsShut, face, wave, backOut, end])).toBe(true);
    expect(isRising(Object.values(BACK))).toBe(true);
  });

  test("the whole ride is about 3 seconds", () => {
    const { away, back } = getRideTimes(true);
    expect(away.end + back.end).toBeGreaterThanOrEqual(RIDE_MS.least);
    expect(away.end + back.end).toBeLessThanOrEqual(RIDE_MS.most);
  });

  test("he is in the tram before it leaves, and gets out when it stands", () => {
    expect(AWAY.backOut).toBeGreaterThan(AWAY.doorIsShut);
    const stands = getRollInPoints(900).find(({ transform }) =>
      transform.includes("translate(0px"),
    );
    expect(BACK.hop).toBeGreaterThanOrEqual(stands.at);
  });

  // The browser takes no points that go back in time, and then nothing moves at all.
  test.each(Object.values(STAGINGS))(
    "every point comes after the one before, $name",
    ({ player }) => {
      const { away, back } = getRuns(player);
      for (const [plan, end] of [
        [getAwayPlan(away), AWAY.end],
        [getBackPlan(back), BACK.end],
      ]) {
        for (const [part, points] of Object.entries({ ...plan.pictures, ...plan.moves })) {
          expect(isInOrder(points, end), part).toBe(true);
        }
      }
      expect(isInOrder(getBackOutPoints(900, AWAY), AWAY.end)).toBe(true);
      expect(isInOrder(getRollInPoints(900), BACK.end)).toBe(true);
    },
  );
});

describe.each(Object.values(STAGINGS))("the way, $name", ({ name, player }) => {
  const runs = getRuns(player);
  const away = runs.away.spots;
  const back = runs.back.spots;
  const lever = getLeverSpot(player);

  test("from his place at the lever to the front door, and back to the same place", () => {
    expect(away[0]).toMatchObject({ ...lever, scale: player.scale, at: AWAY.run });
    expect(away.at(-2)).toMatchObject(DOOR_FOOT);
    expect(away.at(-1)).toMatchObject({ ...DOOR_SILL, at: AWAY.inside });
    expect(back[0]).toMatchObject({ ...DOOR_SILL, at: BACK.hop });
    expect(back.at(-1).x).toBeCloseTo(lever.x);
    expect(back.at(-1).y).toBeCloseTo(lever.y);
    expect(back.at(-1).scale).toBeCloseTo(player.scale);
    expect(back.at(-1).at).toBe(BACK.stands);
  });

  test.each([
    ["to the tram", runs.away.steps, away],
    ["back", runs.back.steps, back],
  ])("no shoe slides over the grass, %s", (_, steps, way) => {
    for (const { at, lands, end, from, to } of steps) {
      expect(isRising([at, lands, end])).toBe(true);
      // From its landing to the next jump he stands on one spot.
      const spots = way.filter((point) => point.at >= lands && point.at <= end);
      expect(spots.length).toBeGreaterThan(0);
      for (const spot of spots) {
        expect(spot).toMatchObject(to);
      }
      expect(Math.hypot(to.x - from.x, to.y - from.y) / to.scale).toBeLessThan(LONGEST_STEP);
    }
    steps.slice(1).forEach(({ from }, index) => expect(from).toEqual(steps[index].to));
  });

  test("each step shows a landing, the lowest moment, a knee up and the flight, one leg after the other", () => {
    for (const [plan, name] of [
      [getAwayPlan(runs.away), "away"],
      [getBackPlan(runs.back), "back"],
    ]) {
      const frames = plan.pictures[".scene-rider-body"]
        .map(({ picture }) => picture)
        .filter((picture) => picture?.startsWith(name))
        .map((picture) => Number(picture.split("-")[1]));
      expect(frames).toHaveLength(4 * player.runSteps);
      const isNext = (frame, index) => index === 0 || frame === (frames[index - 1] % 8) + 1;
      expect(frames.every(isNext)).toBe(true);
    }
  });

  test("he stops in front of the tram, on the gravel", () => {
    expect(DOOR_FOOT.y).toBeGreaterThan(DOOR_SILL.y);
    expect(DOOR_FOOT.y).toBeLessThan(MAIN_TRACK_FOOT);
    expect(DOOR_FOOT.y).toBeLessThan(player.y);
  });

  test("he fits through the door: he is not higher than it", () => {
    for (const hop of ["hop-in", "hop-out"]) {
      expect(getSprite(`player/ride/${hop}`).height * DOOR_SILL.scale).toBeLessThan(DOOR.height);
    }
  });

  test.each([0, 1, 2])("no plant of tile %i stands in his way", (tile) => {
    const runner = Object.entries(sizes.sprites)
      .filter(([name]) => /ride\/(away|back)-|ride\/brake/.test(name))
      .map(([name]) => getSprite(name));
    const width = Math.max(...runner.map((picture) => picture.width));
    const height = Math.max(...runner.map((picture) => picture.height));
    const bodies = away.map(({ x, y, scale }) => ({
      left: x - (width * scale) / 2,
      right: x + (width * scale) / 2,
      top: y - height * scale,
      bottom: y,
    }));
    for (const tram of TRAMS) {
      const plants = getPlants({ tile, place: 0, tram, part: "near", staging: name });
      const inTheWay = plants.filter(({ plant, x, y, size }) => {
        const { footX, footY, bodyLeft, bodyRight } = getSprite(`plants/${plant}/day`);
        return bodies.some(
          ({ left, right, top, bottom }) =>
            x + (bodyRight - footX) * size > left &&
            x - (footX - bodyLeft) * size < right &&
            y > top &&
            y - footY * size < bottom,
        );
      });
      expect(inTheWay).toEqual([]);
    }
    expect(Math.max(...away.map(({ y }) => y))).toBeLessThan(SCENE_HEIGHT);
  });
});
