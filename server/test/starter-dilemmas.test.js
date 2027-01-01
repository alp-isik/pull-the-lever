// The starter dilemmas that npm run seed adds (server/src/db/dilemmas.json).
import { describe, expect, test } from "vitest";
import starterDilemmas from "../src/db/dilemmas.json" with { type: "json" };
import { parseText, parseTrack } from "../src/validation.js";

// Shorter than the limits of the admin form, so a text stays big and a label fits its card on a
// small phone.
const MAX_STARTER_TEXT_LENGTH = 130;
const MAX_STARTER_LABEL_LENGTH = 16;

describe("the starter dilemmas", () => {
  test("each has its own key", () => {
    const keys = starterDilemmas.map((dilemma) => dilemma.key);
    expect(keys).not.toContain(undefined);
    expect(new Set(keys).size).toBe(starterDilemmas.length);
  });

  test.each(starterDilemmas)("$key passes the same checks as the admin form", (dilemma) => {
    expect(parseText(dilemma.text, MAX_STARTER_TEXT_LENGTH)).toBe(dilemma.text);
    for (const track of [dilemma.doNothing, dilemma.pullTheLever]) {
      expect(parseTrack(track)).toEqual(track);
      expect(track.trackLabel.length).toBeLessThanOrEqual(MAX_STARTER_LABEL_LENGTH);
    }
  });
});
