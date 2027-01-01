// What the widest window shows of the track that the tram did not take, now and in the next question.
import { expect, test } from "vitest";
import { TILE_WIDTH, TRACK_END_X } from "../src/components/scene/geometry.js";
import { getSprite } from "../src/components/scene/pictures/sprites.js";
import { STAGINGS } from "../src/components/scene/stagings.js";

// In units.
const WIDEST_WINDOW = 2000;

test("the buffer stop comes and goes out of sight", () => {
  const { width } = getSprite("tracks/buffer-stop");
  const { wait } = STAGINGS.wide.camera;
  expect(TRACK_END_X).toBeGreaterThan(wait + WIDEST_WINDOW / 2);
  // In the next question it lies one tile to the left.
  expect(TRACK_END_X + width - TILE_WIDTH).toBeLessThan(wait - WIDEST_WINDOW / 2);
});
