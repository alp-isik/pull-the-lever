// The starter dilemmas of a new game (server/src/db/dilemmas.json).
import { describe, expect, test } from "vitest";
import starterDilemmas from "../src/db/dilemmas.json" with { type: "json" };
import { parseText, parseTrack } from "../src/validation.js";

// Shorter than the limits of the admin form, so a text stays big and a label fits its card on a
// small phone.
const MAX_STARTER_TEXT_LENGTH = 130;
const MAX_STARTER_LABEL_LENGTH = 16;
// The line that says what an answer did has 2 rows on a small phone.
const MAX_OUTCOME_LENGTH = 60;

describe("the starter dilemmas", () => {
  test("each has its own key", () => {
    const keys = starterDilemmas.map((dilemma) => dilemma.key);
    expect(keys).not.toContain(undefined);
    expect(new Set(keys).size).toBe(starterDilemmas.length);
  });

  test.each(starterDilemmas)("$key passes the same checks as the admin form", (dilemma) => {
    expect(parseText(dilemma.text, MAX_STARTER_TEXT_LENGTH)).toBe(dilemma.text);
    for (const { outcome, ...track } of [dilemma.doNothing, dilemma.pullTheLever]) {
      expect(parseTrack(track)).toEqual(track);
      expect(track.trackLabel.length).toBeLessThanOrEqual(MAX_STARTER_LABEL_LENGTH);
      expect(parseText(outcome, MAX_OUTCOME_LENGTH)).toBe(outcome);
    }
  });

  test("each answer has its own line about what it did", () => {
    const outcomes = starterDilemmas.flatMap(({ doNothing, pullTheLever }) => [
      doNothing.outcome,
      pullTheLever.outcome,
    ]);
    expect(new Set(outcomes).size).toBe(outcomes.length);
  });

  // The same person would lie on the main track twice.
  test("two dilemmas with one or two strangers never follow each other", () => {
    const labels = starterDilemmas.map(({ doNothing }) => doNothing.trackLabel);
    expect(labels).toContain("1 stranger");
    expect(labels.join(", ")).not.toMatch(/\b[12] strangers?, [12] stranger/);
  });

  test("you are on the track of the last one", () => {
    expect(starterDilemmas.at(-1).pullTheLever.trackLabel).toBe("You");
  });
});
