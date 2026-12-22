// Where a quay end closes the river at the join of two tiles after a derail
// (client/src/components/scene/land/backdrops.js).
import { expect, test } from "vitest";
import { getJoinWater } from "../src/components/scene/land/backdrops.js";

// Every city has its river at every tile edge, and the countryside has only land.
test("the river of the tile before ends at the land of the countryside", () => {
  expect(getJoinWater("istanbul", "countryside", 0)).toBe("before");
  expect(getJoinWater("oslo", "countryside", 2)).toBe("before");
});

test("the river of this tile starts after the countryside", () => {
  expect(getJoinWater("countryside", "melbourne", 2)).toBe("this");
});

test("two cities, or the countryside with itself, join without a quay end", () => {
  expect(getJoinWater("lisbon", "oslo", 1)).toBeNull();
  expect(getJoinWater("melbourne", "melbourne", 0)).toBeNull();
  expect(getJoinWater("countryside", "countryside", 1)).toBeNull();
});
