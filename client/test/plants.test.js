// The plants in the grass (client/src/components/scene/land/plantSpots.js).
import { describe, expect, test } from "vitest";
import sizes from "../src/assets/scene/sizes.json" with { type: "json" };
import { getPlants } from "../src/components/scene/land/plantSpots.js";
import { STAGINGS } from "../src/components/scene/stagings.js";
import { TRAMS } from "../src/components/scene/tram/trams.js";

const TILES = [0, 1, 2];
// A few single flowers and not a flower bed.
const MOST_ON_A_TILE = 9;
// Two that stand closer than this are a pair, and a third one next to them would be a clump.
const PAIR = 60;

function getTile(tile, tram, staging) {
  return ["far", "near"].flatMap((part) => getPlants({ tile, place: 0, tram, part, staging }));
}

describe.each(Object.keys(STAGINGS))("on the %s scene", (staging) => {
  test.each(TRAMS)("each plant of %s has its pictures", (tram) => {
    for (const { plant } of TILES.flatMap((tile) => getTile(tile, tram, staging))) {
      expect(sizes.sprites).toHaveProperty([`plants/${plant}/day`]);
      expect(sizes.sprites).toHaveProperty([`plants/${plant}/night`]);
    }
  });

  test.each(TILES)("few plants on tile %i, one or two together", (tile) => {
    const plants = getTile(tile, "oslo", staging);
    expect(plants.length).toBeLessThanOrEqual(MOST_ON_A_TILE);
    for (const { x, y } of plants) {
      const near = plants.filter((other) => Math.hypot(other.x - x, other.y - y) < PAIR);
      expect(near.length).toBeLessThanOrEqual(2);
    }
  });

  test("the nearer to us a plant stands, the bigger it is", () => {
    const plants = TILES.flatMap((tile) => getTile(tile, "oslo", staging));
    const sorted = plants.toSorted((a, b) => a.y - b.y).map(({ size }) => size);
    expect(sorted).toEqual(sorted.toSorted((a, b) => a - b));
  });
});

test("each place has flowers of its own", () => {
  const getFlowers = (tram) =>
    TILES.flatMap((tile) => getTile(tile, tram, "wide"))
      .filter(({ isOfPlace }) => isOfPlace)
      .map(({ plant }) => plant)
      .toSorted()
      .join();
  expect(new Set(TRAMS.map(getFlowers)).size).toBe(TRAMS.length);
});
