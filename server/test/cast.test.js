// The dolls the Play page draws on each track, picked from the track's label
// (client/src/components/scene/cast.js).
import { describe, expect, test } from "vitest";
import sizes from "../../client/src/assets/scene/sizes.json" with { type: "json" };
import { getCast } from "../../client/src/components/scene/cast.js";
import starterDilemmas from "../src/db/dilemmas.json" with { type: "json" };

describe("the dolls on a track", () => {
  test.each([
    ["The man who tied them", 1, ["villain"]],
    ["Their captor", 1, ["villain"]],
    ["Your worst enemy", 1, ["villain"]],
    ["5 selfie-takers", 2, ["selfie", "selfie"]],
    ["1 railway worker", 1, ["worker"]],
    ["2 children", 2, ["child", "child"]],
    ["Your child", 1, ["child"]],
    ["1 child aged 10", 1, ["child"]],
    ["5 aged 90", 2, ["old", "old"]],
    ["5 murderers", 1, ["prisoner"]],
    ["5 bank robbers", 1, ["robber"]],
    ["1 doctor", 1, ["surgeon"]],
    ["The world's best surgeon", 1, ["surgeon"]],
    ["1 cancer scientist", 1, ["scientist"]],
    ["A pregnant woman", 1, ["pregnant"]],
    ["Mother-to-be", 1, ["pregnant"]],
    ["Your mother", 1, ["mother"]],
    ["You", 1, ["you"]],
  ])("%s gets its own doll", (label, people, dolls) => {
    expect(getCast("top", label, people)).toEqual(dolls);
  });

  test("a label that names nobody special gets plain dolls, other ones on each track", () => {
    expect(getCast("top", "5 strangers", 5)).toEqual([
      "doll-1",
      "doll-2",
      "doll-3",
      "doll-4",
      "doll-5",
    ]);
    expect(getCast("bottom", "1 person", 1)).toEqual(["doll-6"]);
    expect(getCast("bottom", "1 + your trial", 1)).toEqual(["doll-6"]);
  });

  test("a track never shows more than 5 dolls, and always at least 1", () => {
    expect(getCast("top", "100 people", 100)).toHaveLength(5);
    expect(getCast("top", "", 0)).toHaveLength(1);
  });

  test("every doll has its own calm, worried, crying and dead picture", () => {
    const roles = ["villain", "worker", "selfie", "child", "prisoner", "robber", "surgeon"];
    const moreRoles = ["scientist", "old", "pregnant", "you", "mother"];
    const plainDolls = [1, 2, 3, 4, 5, 6].map((number) => `doll-${number}`);
    for (const name of [...roles, ...moreRoles, ...plainDolls]) {
      for (const state of ["calm", "worried", "crying", "dead"]) {
        expect(sizes.sprites).toHaveProperty(`${name}-${state}`);
      }
    }
  });

  test("every starter dilemma gets one doll for each person on each track", () => {
    for (const dilemma of starterDilemmas) {
      for (const [side, track] of [
        ["top", dilemma.doNothing],
        ["bottom", dilemma.pullTheLever],
      ]) {
        expect(getCast(side, track.trackLabel, track.peopleOnTrack)).toHaveLength(
          track.peopleOnTrack,
        );
      }
    }
  });
});
