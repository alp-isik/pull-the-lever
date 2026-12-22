// The times and the way of the ride in the tram (client/src/components/scene/ride/).
import { describe, expect, test } from "vitest";
import sizes from "../src/assets/scene/sizes.json" with { type: "json" };
import { SCENE_HEIGHT } from "../src/components/scene/geometry.js";
import { getPlantSpots } from "../src/components/scene/land/plantSpots.js";
import { getSprite } from "../src/components/scene/pictures/sprites.js";
import { DOOR, DOOR_FOOT, DOOR_SILL } from "../src/components/scene/ride/door.js";
import {
  AWAY,
  BACK,
  getAwayWay,
  getBackWay,
  getLeverSpot,
  getRideTimes,
  getStepTimes,
} from "../src/components/scene/ride/rideTimes.js";
import { STAGINGS } from "../src/components/scene/stagings.js";

// The tram alone took 1.8 s. The ride may take 2 to 3 s more.
const RIDE_MS = { least: 3800, most: 4800 };
const MAIN_TRACK_FOOT = 361;

const isRising = (numbers) =>
  numbers.every((number, index) => index === 0 || number > numbers[index - 1]);

describe("the times", () => {
  test("each moment comes after the one before it", () => {
    const { doorIsShut, face, wave, backOut, end } = AWAY;
    const before = [AWAY.look, AWAY.run, AWAY.doorOpens, AWAY.hop, AWAY.inside];
    expect(isRising([...before, doorIsShut, face, wave, backOut, end])).toBe(true);
    expect(isRising(Object.values(BACK))).toBe(true);
  });

  test("the whole ride is 2 to 3 seconds longer than the tram alone", () => {
    const getLength = ({ away, back }) => away.end + back.end;
    expect(getLength(getRideTimes(false))).toBe(1800);
    const length = getLength(getRideTimes(true));
    expect(length).toBeGreaterThanOrEqual(RIDE_MS.least);
    expect(length).toBeLessThanOrEqual(RIDE_MS.most);
  });

  test("he is in the tram before it leaves, and gets out when it stands", () => {
    expect(AWAY.backOut).toBeGreaterThan(AWAY.doorIsShut);
    expect(BACK.hop).toBe(getRideTimes(false).back.end);
  });

  test.each(Object.values(STAGINGS))("one sound for each step, $name", ({ player }) => {
    const steps = getStepTimes(player, AWAY.run, AWAY.hop);
    expect(steps).toHaveLength(player.runSteps);
    expect(steps[0]).toBe(AWAY.run);
    expect(steps.at(-1)).toBeLessThan(AWAY.hop);
  });
});

describe.each(Object.values(STAGINGS))("the way, $name", ({ name, player }) => {
  const away = getAwayWay(player);
  const back = getBackWay(player);
  const lever = getLeverSpot(player);

  test("from his place at the lever to the front door, and back to the same place", () => {
    expect(away[0]).toMatchObject({ ...lever, scale: player.scale, at: AWAY.run });
    expect(away.at(-2)).toMatchObject(DOOR_FOOT);
    expect(away.at(-1)).toMatchObject({ ...DOOR_SILL, at: AWAY.inside });
    expect(back[0]).toMatchObject({ ...DOOR_SILL, at: BACK.hop });
    expect(back.at(-1).x).toBeCloseTo(lever.x);
    expect(back.at(-1).y).toBeCloseTo(lever.y);
    expect(back.at(-1).scale).toBeCloseTo(player.scale);
    expect(back.at(-1).at).toBe(BACK.lever);
  });

  // A longer step than the legs can make looks like sliding, and so does a step that is long for his size there.
  test("each step is as long as his legs allow for his size there", () => {
    const steps = away.slice(1, -1).map((spot, index) => {
      const before = away[index];
      return Math.hypot(spot.x - before.x, spot.y - before.y) / before.scale;
    });
    for (const step of steps) {
      expect(step).toBeCloseTo(steps[0], 5);
      expect(step).toBeLessThan(42);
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
      .filter(([name]) => /ride\/(away|back)-/.test(name))
      .map(([name]) => getSprite(name));
    const width = Math.max(...runner.map((picture) => picture.width));
    const height = Math.max(...runner.map((picture) => picture.height));
    const bodies = away.map(({ x, y, scale }) => ({
      left: x - (width * scale) / 2,
      right: x + (width * scale) / 2,
      top: y - height * scale,
      bottom: y,
    }));
    const inTheWay = getPlantSpots(tile, "near", name).filter(({ plant, x, y, size = 1 }) => {
      const picture = getSprite(`plants/${plant}/day`);
      const reach = (picture.width * size) / 2;
      return bodies.some(
        ({ left, right, top, bottom }) =>
          x + reach > left && x - reach < right && y > top && y - picture.height * size < bottom,
      );
    });
    expect(inTheWay).toEqual([]);
    expect(Math.max(...away.map(({ y }) => y))).toBeLessThan(SCENE_HEIGHT);
  });
});
