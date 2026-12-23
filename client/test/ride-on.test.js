// The times and the way of the player who rides along with the tram (client/src/components/scene/ride/boardPlan.js): how
// he gets on it after a vote, and how he gets out at the next question.
import { describe, expect, test } from "vitest";
import {
  LEVER_GRASS,
  TILE_WIDTH,
  TRACK_END_X,
  WHOLE_GRASS,
} from "../src/components/scene/geometry.js";
import { getSprite } from "../src/components/scene/pictures/sprites.js";
import {
  getBoardPlan,
  getBoardRun,
  getRideOn,
  getRideOnPlan,
} from "../src/components/scene/ride/boardPlan.js";
import { DOOR_FOOT, DOOR_SILL } from "../src/components/scene/ride/door.js";
import { getPictureOpacity } from "../src/components/scene/ride/ridePlan.js";
import { BACK, getLeverSpot } from "../src/components/scene/ride/rideTimes.js";
import { STAGINGS } from "../src/components/scene/stagings.js";

// The hand has the lever this long after a press on "Pull it", in ms.
const LEVER_MS = 400;
// The tram waits this long for him.
const BOARDING_MS = 600;
const HIT_MS = 1300;
const DRIVE_MS = 1300;
// How far he may fly with one step, next to his own height of about 143 units.
const LONGEST_STEP = 110;
// The widest window shows this many units across.
const WIDEST_WINDOW = 2000;

// The browser takes no points that go back in time, and then nothing moves at all.
function expectInOrder(plan, end) {
  for (const [part, points] of Object.entries({ ...plan.pictures, ...plan.moves })) {
    const all = [0, ...points.map(({ at }) => at), end];
    expect(
      all.every((at, index) => index === 0 || at >= all[index - 1]),
      part,
    ).toBe(true);
  }
}

// The pictures that wait for their turn do not add up to a ghost, and the next one is on the page already.
function expectNoGhosts({ pictures }) {
  for (const points of Object.values(pictures)) {
    const names = [...new Set(points.map(({ picture }) => picture))].filter(Boolean);
    const opacities = names.map((name) => getPictureOpacity(points, name));
    points.forEach(({ picture }, index) => {
      const shown = opacities.map((points) => points[index].opacity);
      const ghost = shown.filter((opacity) => opacity < 1).reduce((sum, one) => sum + one, 0);
      expect(ghost).toBeLessThan(0.02);
      expect(shown.filter((opacity) => opacity === 1)).toHaveLength(picture ? 1 : 0);
      const next = names.indexOf(points[index + 1]?.picture);
      if (next >= 0) {
        expect(shown[next]).toBeGreaterThan(0);
      }
    });
  }
}

const cases = Object.values(STAGINGS).flatMap(({ name, player }) =>
  [false, true].map((isPulled) => ({ name, player, isPulled, vote: isPulled ? "pull" : "leave" })),
);

describe.each(cases)("he gets on the tram, $name, $vote", ({ player, isPulled }) => {
  const turnsAt = isPulled ? LEVER_MS : 0;
  const run = getBoardRun(player, { turnsAt, leaves: turnsAt + BOARDING_MS });
  const { times, steps, spots } = run;

  test("from the lever, when his hand is done with it, through the door of the tram that waits", () => {
    expect(times.start).toBe(turnsAt);
    expect(spots[0]).toMatchObject({ ...getLeverSpot(player), scale: player.scale });
    expect(spots[0].at).toBeGreaterThanOrEqual(turnsAt);
    expect(spots.at(-2)).toMatchObject(DOOR_FOOT);
    expect(spots.at(-1)).toMatchObject({ ...DOOR_SILL, at: times.inside });
  });

  test("the tram sets off when he has landed in it", () => {
    expect(times.leaves).toBeGreaterThan(times.inside);
  });

  test("no shoe slides over the grass, and each step starts where the last one ended", () => {
    for (const { lands, end, from, to } of steps) {
      const standing = spots.filter(({ at }) => at >= lands && at <= end);
      expect(standing.length).toBeGreaterThan(0);
      standing.forEach((spot) => expect(spot).toMatchObject({ x: to.x, y: to.y }));
      expect(Math.hypot(to.x - from.x, to.y - from.y) / to.scale).toBeLessThan(LONGEST_STEP);
    }
    steps.slice(1).forEach(({ from }, index) => expect(from).toEqual(steps[index].to));
  });

  test("he is at the window before the hit, and gets a shock with it", () => {
    const faces = getBoardPlan(run, turnsAt + HIT_MS).pictures[".scene-rider-face"];
    expect(faces.map(({ picture }) => picture)).toEqual([null, "worried", "gasp", "shocked"]);
    expect(faces.at(-1).at).toBe(turnsAt + HIT_MS);
  });

  test("every point comes after the one before, and nothing shows as a ghost", () => {
    const hitMs = turnsAt + HIT_MS;
    const plan = getBoardPlan(run, hitMs);
    expectInOrder(plan, hitMs + 400);
    expectNoGhosts(plan);
  });
});

describe.each(Object.values(STAGINGS))("he gets out at the next question, $name", ({ player }) => {
  const rideOn = getRideOn(player, DRIVE_MS);
  const { run, runAt, end } = rideOn;
  const plan = getRideOnPlan(rideOn);

  test("when the tram stands, and his way ends at the lever", () => {
    expect(runAt + BACK.hop).toBe(DRIVE_MS);
    expect(run.spots[0]).toMatchObject(DOOR_SILL);
    const lever = getLeverSpot(player);
    expect(run.spots.at(-1).x).toBeCloseTo(lever.x);
    expect(run.spots.at(-1).y).toBeCloseTo(lever.y);
    expect(end).toBeGreaterThan(runAt + BACK.stands);
  });

  test("he still has the face of the hit, and calms down on the way", () => {
    const faces = plan.pictures[".scene-rider-face"].map(({ picture }) => picture);
    expect(faces).toEqual(["shocked", "gasp", "worried", null]);
  });

  test("every point comes after the one before, and nothing shows as a ghost", () => {
    expectInOrder(plan, end);
    expectNoGhosts(plan);
  });

  test("the grass at his shoes is there only when he is", () => {
    const grass = plan.moves[".scene-round .scene-player-grass"];
    expect(grass.filter(({ clipPath }) => clipPath === WHOLE_GRASS)).toEqual([
      expect.objectContaining({ at: runAt + BACK.stands }),
    ]);
    expect(grass[0]).toMatchObject({ clipPath: LEVER_GRASS });
  });
});

test("the buffer stop comes and goes out of sight", () => {
  const { width } = getSprite("tracks/buffer-stop");
  const { wait } = STAGINGS.wide.camera;
  expect(TRACK_END_X).toBeGreaterThan(wait + WIDEST_WINDOW / 2);
  // In the next question it lies one tile to the left.
  expect(TRACK_END_X + width - TILE_WIDTH).toBeLessThan(wait - WIDEST_WINDOW / 2);
});
