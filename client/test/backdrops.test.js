// Where a quay end closes the river at the join of two tiles after a derail
// (client/src/components/scene/backdrops.js).
import { expect, test } from "vitest";
import { getJoinWater } from "../src/components/scene/backdrops.js";

// Istanbul, Lisbon and Melbourne have their river at every tile edge. Oslo has it at both edges of tile 0 and
// where tiles 1 and 2 join that one, with land where they join each other. The countryside has only land.
test("the river of the tile before ends at a city with land there", () => {
  expect(getJoinWater("lisbon", "oslo", 2)).toBe("before");
  expect(getJoinWater("istanbul", "countryside", 0)).toBe("before");
});

test("the river of this tile starts after a city with land there", () => {
  expect(getJoinWater("oslo", "melbourne", 2)).toBe("this");
});

test("two cities with the river, or two with land, join without a quay end", () => {
  expect(getJoinWater("lisbon", "istanbul", 1)).toBeNull();
  expect(getJoinWater("lisbon", "oslo", 1)).toBeNull();
  expect(getJoinWater("oslo", "countryside", 2)).toBeNull();
  expect(getJoinWater("melbourne", "melbourne", 0)).toBeNull();
});
