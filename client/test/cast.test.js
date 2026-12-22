// The dolls and things the Play page draws on each track, picked from the track's label
// (client/src/components/scene/cast/cast.js).
import { describe, expect, test } from "vitest";
import starterDilemmas from "../../server/src/db/dilemmas.json" with { type: "json" };
import sizes from "../src/assets/scene/sizes.json" with { type: "json" };
import { getCast, getPlace } from "../src/components/scene/cast/cast.js";

// What stands on the two tracks of each starter dilemma, in play order.
const STARTER_CASTS = {
  classic: [["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"], ["doll-6"]],
  "old-lady-or-baby": [["old"], ["baby"]],
  "grandma-or-baby": [["grandma"], ["baby"]],
  "three-or-three": [
    ["doll-1", "doll-2", "doll-3"],
    ["doll-6", "doll-5", "doll-4"],
  ],
  "workers-or-prisoners": [
    ["worker", "worker", "worker"],
    ["prisoner", "prisoner", "prisoner"],
  ],
  "homeless-or-ceo": [["homeless"], ["ceo"]],
  "workers-or-teenager": [["worker", "worker"], ["teenager"]],
  "helpers-or-scientist": [["teacher", "nurse", "firefighter"], ["scientist"]],
  "family-or-strangers": [
    ["mother", "child", "dad"],
    ["doll-6", "doll-5", "doll-4", "doll-3", "doll-2"],
  ],
  "influencers-or-worker": [["influencer-1", "influencer-2", "influencer-3"], ["worker"]],
  "strangers-or-dog": [["doll-1", "doll-2"], ["dog"]],
  "stranger-or-money": [["doll-1"], ["bag"]],
  "stranger-or-car": [["doll-1"], ["car"]],
  "stranger-or-boss": [["doll-1"], ["boss"]],
  "nobody-knows": [["doll-1", "doll-2"], ["doll-6"]],
  "one-begs": [["doll-1", "doll-2", "doll-3", "doll-4"], ["beggar"]],
  "strangers-or-mom": [["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"], ["mother"]],
  "mom-shouts": [["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"], ["mother"]],
  derail: [
    ["doll-1", "doll-2", "doll-3"],
    ["doll-6", "doll-5"],
  ],
  "classic-again": [["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"], ["doll-6"]],
  "you-on-the-track": [["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"], ["you"]],
};

describe("the dolls on a track", () => {
  test.each([
    ["The man who tied them", 1, ["villain"]],
    ["Their captor", 1, ["villain"]],
    ["Your worst enemy", 1, ["villain"]],
    ["5 selfie-takers", 2, ["selfie", "selfie"]],
    ["3 influencers", 3, ["influencer-1", "influencer-2", "influencer-3"]],
    ["1 influencer", 1, ["influencer-1"]],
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
    ["2 babies", 2, ["baby", "baby"]],
    ["1 nurse", 1, ["nurse"]],
    ["Your dad", 1, ["dad"]],
    ["Your grandmother", 1, ["grandma"]],
    ["2 old women", 2, ["old", "old"]],
    ["2 dogs", 2, ["dog", "dog"]],
    ["5 helpers", 5, ["teacher", "nurse", "firefighter", "teacher", "nurse"]],
    ["A family", 2, ["mother", "child"]],
    ["2 moms", 2, ["mother", "mother"]],
    ["2 fathers", 2, ["dad", "dad"]],
    ["2 enemies", 2, ["villain", "villain"]],
    ["Your family dog", 1, ["dog"]],
    ["Your mom's dog", 1, ["dog"]],
    ["A child and a dog", 1, ["child"]],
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
    expect(getCast("top", "2 people in a car", 2)).toEqual(["doll-1", "doll-2"]);
    expect(getCast("top", "1 dog walker", 1)).toEqual(["doll-1"]);
    expect(getCast("top", "1 old man", 1)).toEqual(["doll-1"]);
  });

  test("a thing stands alone, also when the number says more", () => {
    expect(getCast("bottom", "Your new car", 1)).toEqual(["car"]);
    expect(getCast("top", "Bags of money", 4)).toEqual(["bag"]);
  });

  test("a thing always stands on the track: it has no face, so it never sits in the tram", () => {
    for (const label of ["1 passenger car", "2 passengers and bags of money"]) {
      expect(getCast("bottom", label, 1)).toHaveLength(1);
      expect(getPlace("bottom", label)).toBe("track");
    }
  });

  test("only two labels on the lower track change where the people are", () => {
    expect(getPlace("bottom", "2 passengers")).toBe("tram");
    expect(getPlace("bottom", "You")).toBe("lever");
    // On the main track these labels get dolls, as any other label.
    expect(getPlace("top", "2 passengers")).toBe("track");
    expect(getPlace("top", "You")).toBe("track");
    expect(getPlace("bottom", "Your child")).toBe("track");
    expect(getPlace("bottom", "")).toBe("track");
    // The player is there once, also when the number says more.
    expect(getCast("bottom", "You", 3)).toEqual(["you"]);
    expect(getCast("top", "You", 3)).toEqual(["you", "you", "you"]);
  });

  test("a track never shows more than 5 dolls, and always at least 1", () => {
    expect(getCast("top", "100 people", 100)).toHaveLength(5);
    expect(getCast("top", "", 0)).toHaveLength(1);
  });

  test("passengers are always plain people, also with a role in the label", () => {
    expect(getCast("bottom", "2 passengers", 2)).toEqual(["doll-6", "doll-5"]);
    expect(getCast("bottom", "A nurse and 2 other passengers", 3)).toEqual([
      "doll-6",
      "doll-5",
      "doll-4",
    ]);
    // On the main track nobody sits in a tram.
    expect(getCast("top", "A nurse and 2 other passengers", 2)).toEqual(["nurse", "nurse"]);
  });

  test("every doll has its own pictures for the track: tied up, alive and dead", () => {
    const roles = ["villain", "worker", "selfie", "child", "prisoner", "robber", "surgeon"];
    const moreRoles = ["scientist", "old", "pregnant", "you", "mother", "grandma", "baby", "dad"];
    const newerRoles = ["teenager", "homeless", "ceo", "boss", "teacher", "nurse", "firefighter"];
    const influencers = [1, 2, 3].map((number) => `influencer-${number}`);
    const plainDolls = [1, 2, 3, 4, 5, 6].map((number) => `doll-${number}`);
    const otherDolls = ["beggar", "dog", ...influencers, ...plainDolls];
    for (const name of [...roles, ...moreRoles, ...newerRoles, ...otherDolls]) {
      const states = ["calm", "scared", "relieved", "watching", "crying", "dead", "standing"];
      for (const state of states) {
        expect(sizes.sprites).toHaveProperty(`dolls/tied/${name}/${state}`);
      }
    }
  });

  test("only the player and the passengers also have untied pictures, with the steps of the hands", () => {
    const passengers = getCast("bottom", "5 passengers", 5);
    const steps = ["quarter", "half", "threequarter"];
    const states = ["calm", ...steps, "scared", "crying", "dead", "standing"];
    const expected = [...passengers, "you"].flatMap((name) =>
      states.map((state) => `dolls/untied/${name}/${state}`),
    );
    const untied = Object.keys(sizes.sprites).filter((name) => name.startsWith("dolls/untied/"));
    expect(untied.sort()).toEqual(expected.sort());
  });

  test("every thing has a whole and a broken picture, and the lever a left and a pulled one", () => {
    const things = ["things/car", "things/car-wreck", "things/bag", "things/bag-burst"];
    const levers = ["player/lever-left", "player/lever-pulled"];
    for (const name of [...things, ...levers]) {
      expect(sizes.sprites).toHaveProperty(name);
    }
  });

  test("every starter dilemma is in the list above", () => {
    expect(Object.keys(STARTER_CASTS)).toEqual(starterDilemmas.map(({ key }) => key));
  });

  test.each(starterDilemmas)("$key: one doll or thing for each on the track", (dilemma) => {
    const { doNothing, pullTheLever } = dilemma;
    const top = getCast("top", doNothing.trackLabel, doNothing.peopleOnTrack);
    const bottom = getCast("bottom", pullTheLever.trackLabel, pullTheLever.peopleOnTrack);
    expect([top, bottom]).toEqual(STARTER_CASTS[dilemma.key]);
    expect(top).toHaveLength(doNothing.peopleOnTrack);
    expect(bottom).toHaveLength(pullTheLever.peopleOnTrack);
  });
});
