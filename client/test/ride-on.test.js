// The times and the way of the ride to the next question (client/src/components/scene/ride/rideOnPlan.js).
import { describe, expect, test } from "vitest";
import {
  getDollX,
  getSolesY,
  MAIN_Y,
  SCENE_HEIGHT,
  STEP,
  TILE_WIDTH,
} from "../src/components/scene/geometry.js";
import { DOOR_FOOT, DOOR_SILL } from "../src/components/scene/ride/door.js";
import { getRideOn, getRideOnPlan } from "../src/components/scene/ride/rideOnPlan.js";
import { BACK, getLeverSpot } from "../src/components/scene/ride/rideTimes.js";
import { STAGINGS } from "../src/components/scene/stagings.js";
import { WAITING_POSE } from "../src/components/scene/tram/tramPose.js";

// He is at the lever after about this long, so a game of 21 questions never feels like waiting.
const LONGEST_RIDE_MS = 3000;
// How far he may fly with one step, next to his own height of about 143 units.
const LONGEST_STEP = 190;
const DRIVE_MS = 1000;

const cases = Object.values(STAGINGS).flatMap((staging) =>
  ["top", "bottom"].map((pickedSide) => ({ name: staging.name, staging, pickedSide })),
);

describe.each(cases)("$name, after the $pickedSide track", ({ staging, pickedSide }) => {
  const ride = getRideOn(staging, pickedSide, DRIVE_MS);
  const { away, back, backAt, end } = ride;
  const { times, steps, spots } = away;
  // The round before lies one tile to the left, and after a pull one step higher.
  const beforeY = pickedSide === "bottom" ? -STEP : 0;
  const stopX = staging.routes[pickedSide].points.at(-1)[0];

  test("he starts where he stood at the lever before, and gets into the tram where it stopped", () => {
    const lever = getLeverSpot(staging.player);
    expect(spots[0]).toMatchObject({
      at: times.run,
      x: lever.x - TILE_WIDTH,
      y: lever.y + beforeY,
      scale: staging.player.scale,
    });
    const tramX = stopX - TILE_WIDTH - WAITING_POSE.x;
    expect(spots.at(-2).x).toBeCloseTo(DOOR_FOOT.x + tramX);
    expect(spots.at(-2).y).toBeCloseTo(DOOR_FOOT.y);
    expect(spots.at(-1)).toMatchObject({ x: DOOR_SILL.x + tramX, y: DOOR_SILL.y });
    // The tram waits for him on the main track of this question.
    expect(staging.routes[pickedSide].points.at(-1)[1] + beforeY).toBe(MAIN_Y);
  });

  test("the tram leaves with him, and he hops out when it stands", () => {
    expect(times.leaves).toBeGreaterThan(times.inside);
    expect(times.stands).toBe(times.leaves + DRIVE_MS);
    expect(backAt + BACK.hop).toBe(times.stands);
    expect(end).toBeGreaterThan(backAt + BACK.stands);
  });

  test("it is over soon", () => {
    expect(backAt + BACK.stands).toBeLessThan(LONGEST_RIDE_MS);
  });

  test("no shoe slides over the grass", () => {
    for (const { lands, end: next, from, to } of steps) {
      const standing = spots.filter(({ at }) => at >= lands && at <= next);
      expect(standing.length).toBeGreaterThan(0);
      standing.forEach((spot) => expect(spot).toMatchObject({ x: to.x, y: to.y }));
      const size = (from.scale + to.scale) / 2;
      expect(Math.hypot(to.x - from.x, to.y - from.y) / size).toBeLessThan(LONGEST_STEP);
    }
    steps.slice(1).forEach(({ from }, index) => expect(from).toEqual(steps[index].to));
  });

  // Those who still sit on the lower track, or those who lie in front of it.
  const people = Array.from({ length: 5 }, (_, index) =>
    pickedSide === "top"
      ? { x: getDollX(5, index), y: getSolesY("bottom"), halfWidth: 40 }
      : { ...staging.getLyingSpot("bottom", 5, index), halfWidth: 70 },
  );

  test("he runs in front of the people, and never out of the picture", () => {
    const run = steps.filter(({ frames }) => frames === "along");
    for (const { to } of run) {
      const x = to.x + TILE_WIDTH;
      const y = to.y - beforeY;
      const inTheWay = people.filter((one) => Math.abs(one.x - x) < one.halfWidth && one.y > y);
      expect(inTheWay).toEqual([]);
      expect(y).toBeLessThan(SCENE_HEIGHT - 5);
    }
  });

  test("one leg after the other, along the track and then up to the door", () => {
    const frames = steps.map((step) => step.frames);
    expect(frames).toContain("along");
    expect(frames.at(-1)).toBe("away");
    expect(frames.lastIndexOf("along")).toBeLessThan(frames.indexOf("away"));
  });

  // The browser takes no points that go back in time, and then nothing moves at all.
  test("every point comes after the one before", () => {
    const plan = getRideOnPlan(ride);
    for (const [part, points] of Object.entries({ ...plan.pictures, ...plan.moves })) {
      const all = [0, ...points.map(({ at }) => at), end];
      expect(
        all.every((at, index) => index === 0 || at >= all[index - 1]),
        part,
      ).toBe(true);
    }
    expect(back.times).toBe(BACK);
  });
});
