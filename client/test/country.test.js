// The countryside behind the dark blue tram could be real: the layout of its 3 tiles (scripts/art/backdrops/country.js)
// passes the check, and the check refuses what no farm has (country-mistakes.js). It needs no picture.
import { expect, test } from "vitest";
import { COUNTRY, COUNTRY_TOYS } from "../../scripts/art/backdrops/country.js";
import { layOutCountry, layOutCountryTile } from "../../scripts/art/backdrops/country-layout.js";
import { shapeLand } from "../../scripts/art/backdrops/country-land.js";

const FARM = COUNTRY[0];
const layOut = (tile) => layOutCountryTile(tile, COUNTRY_TOYS);
const withToy = (toy) => ({ ...FARM, toys: [...FARM.toys, toy] });
const withoutToy = (name) => ({ ...FARM, toys: FARM.toys.filter((toy) => toy[0] !== name) });

test("the 3 tiles of the countryside could be real", () => {
  expect(layOutCountry(COUNTRY, COUNTRY_TOYS)).toHaveLength(3);
});

test("every tile has land of its own, and all of them have the same edges", () => {
  const lands = COUNTRY.map(({ land }) => shapeLand(land));
  const getLines = (x) => lands.map((land) => Math.round(land.getRidge(x)));
  expect(new Set(getLines(800)).size).toBe(3);
  for (const x of [0, 2171]) {
    const lines = getLines(x);
    expect(Math.max(...lines) - Math.min(...lines)).toBeLessThan(8);
  }
});

test("a thing further up the hill is smaller, and one on the hills behind is the smallest", () => {
  const { toys } = layOut(FARM);
  const getSize = (name) => toys.find((toy) => toy.name === name).size;
  expect(getSize("lamb")).toBeGreaterThan(getSize("barn"));
  expect(getSize("barn")).toBeGreaterThan(getSize("church"));
});

test.each([
  ["a sheep in the air", withToy(["sheep-facing", 900, 60]), "floats"],
  ["a cow half over the top of a hill", withToy(["cow-grazing", 1000, 88]), "floats"],
  ["a sheep in the wheat", withToy(["sheep-facing", 1560, 200]), "stands on a field"],
  ["a tractor on the grass", withToy(["tractor", 920, 232]), "is not on a field"],
  ["a sheep on the path", withToy(["sheep-facing", 1040, 222]), "stands on a path"],
  ["a cabin without a path", withToy(["red-cabin", 460, 234]), "has no path to its door"],
  ["a tree in front of the door", withToy(["apple-tree", 1240, 234]), "in front of the door"],
  ["two copies side by side", withToy(["lamb", 672, 233]), "the same toy twice"],
  ["a hen far from its house", withToy(["hen-white", 900, 234]), "far from its hen-house"],
  ["a sheep behind the wall", withToy(["sheep-facing", 900, 250]), "behind the wall"],
  ["a tree at the edge of the tile", withToy(["birch", 60, 200]), "over the edge"],
  ["a tree up to the sun", withToy(["oak", 1120, 100]), "reaches up to the sun"],
  ["a sheep in the pond", { ...FARM, water: [["pond", 740, 232]] }, "stands in the water"],
  [
    "a path through a field",
    {
      ...FARM,
      fields: [...FARM.fields, { crop: "corn", far: [980, 1100, 20], near: [980, 1100, 50] }],
    },
    "runs over a field",
  ],
  [
    "a path into nowhere",
    {
      ...FARM,
      paths: FARM.paths.map((path) =>
        path.from === "barn" ? { ...path, points: [[1420, 230]] } : path,
      ),
    },
    "ends in the grass",
  ],
  [
    "a crowd",
    {
      ...FARM,
      toys: [
        ...FARM.toys,
        ...Array.from({ length: 12 }, (_, index) => ["lamb", 300 + index * 40, 236]),
      ],
    },
    "this is a calm place",
  ],
])("the layout refuses %s", (_, tile, mistake) => {
  expect(() => layOut(tile)).toThrow(mistake);
});

test("the layout names what is wrong after a bad path too", () => {
  const corn = { crop: "corn", far: [980, 1100, 20], near: [980, 1100, 50] };
  const crowd = Array.from({ length: 12 }, (_, index) => ["lamb", 300 + index * 40, 236]);
  const tile = { ...FARM, fields: [...FARM.fields, corn], toys: [...FARM.toys, ...crowd] };
  expect(() => layOut(tile)).toThrow(/runs over a field[^]*this is a calm place/);
});

test("a path needs its house", () => {
  expect(() => layOut(withoutToy("barn"))).toThrow('A path from "barn", which is not there.');
});
