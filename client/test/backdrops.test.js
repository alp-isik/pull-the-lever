// Every tram has a painting behind it, and its tiles go round (client/src/components/scene/land/backdrops.js).
import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import {
  getBackdrop,
  getTileNumber,
  getTilePicture,
} from "../src/components/scene/land/backdrops.js";
import { TRAMS } from "../src/components/scene/tram/trams.js";

test.each(TRAMS)("the land of the %s tram has all its pictures", (tram) => {
  const pictures = ["day", "night"].flatMap((mode) =>
    [0, 1, 2].map((tile) => getTilePicture(getBackdrop(tram), tile, mode)),
  );
  const missing = pictures.filter(
    (picture) => !existsSync(`client/src/assets/scene/${picture}.webp`),
  );
  expect(missing).toEqual([]);
});

test("the tiles go round: before the first comes the last, and after the last the first", () => {
  expect([getTileNumber(0, -1), getTileNumber(1, 0), getTileNumber(2, 1)]).toEqual([2, 1, 0]);
});
