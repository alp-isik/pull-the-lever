// The dolls and things the Play page draws on each track, picked from the track's label
// (client/src/components/scene/cast/cast.js).
import { describe, expect, test } from "vitest";
import starterDilemmas from "../../server/src/db/dilemmas.json" with { type: "json" };
import sizes from "../src/assets/scene/sizes.json" with { type: "json" };
import { getCast, getPlace, getRoles } from "../src/components/scene/cast/cast.js";

// What stands on the two tracks of each starter dilemma, in play order.
const STARTER_CASTS = {
  classic: [["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"], ["doll-6"]],
  "old-lady-or-baby": [["grandma"], ["baby"]],
  "grandma-or-baby": [["grandma"], ["baby"]],
  "three-or-three": [
    ["doll-1", "doll-2", "doll-3"],
    ["doll-6", "doll-5", "doll-4"],
  ],
  "robber-or-boss": [["robber"], ["boss"]],
  "homeless-or-ceo": [["homeless"], ["ceo"]],
  "workers-or-teenager": [["worker", "worker"], ["teenager"]],
  "stranger-or-money": [["doll-1"], ["bag"]],
  "firefighter-or-kid": [["firefighter"], ["child"]],
  "stranger-or-car": [["doll-1"], ["car"]],
  "ex-or-car": [["influencer-1"], ["car"]],
  "family-or-strangers": [
    ["selfie", "child", "dad"],
    ["doll-6", "doll-5", "doll-4", "doll-3", "doll-2"],
  ],
  "brother-or-husband": [["teacher"], ["influencer-2"]],
  "strangers-or-dog": [["doll-1", "doll-2"], ["dog"]],
  "dogs-or-hater": [["dog", "dog", "dog", "dog", "dog"], ["influencer-3"]],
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
    ["2 old women", 2, ["grandma", "old"]],
    ["2 dogs", 2, ["dog", "dog"]],
    ["5 helpers", 5, ["teacher", "nurse", "firefighter", "teacher", "nurse"]],
    ["A family", 2, ["selfie", "child"]],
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

describe("who the dolls are", () => {
  test.each([
    ["top", "3 strangers", ["doll", "doll", "doll"]],
    ["bottom", "2 passengers", ["doll", "doll"]],
    ["bottom", "You", ["you"]],
    ["top", "2 old ladies", ["old", "old"]],
    ["top", "3 influencers", ["influencer", "influencer", "influencer"]],
    ["top", "Family of 3", ["mother", "child", "dad"]],
    ["top", "Your ex", ["ex"]],
    ["top", "Your brother", ["brother"]],
    ["top", "His husband", ["husband"]],
    ["top", "Your brother's car", ["car"]],
  ])("%s: %s", (side, label, roles) => {
    expect(getRoles(side, label, roles.length)).toEqual(roles);
  });

  // Who somebody is over all the questions: the old lady is the grandma of the question after hers, and everybody with
  // no name is a stranger. "Your dog" is another dog than the five dogs, and so on.
  function getPerson(role, label) {
    const isFamily = /^family/i.test(label);
    if (role === "old" || role === "grandma") {
      return "your grandma";
    }
    return isFamily
      ? `the ${role} of the family`
      : `${/^your /i.test(label) ? "your " : ""}${role}`;
  }

  test("in the starter questions, nobody has the doll of somebody else", () => {
    const people = new Map();
    for (const { doNothing, pullTheLever } of starterDilemmas) {
      for (const [side, { trackLabel, peopleOnTrack }] of [
        ["top", doNothing],
        ["bottom", pullTheLever],
      ]) {
        const names = getCast(side, trackLabel, peopleOnTrack);
        const roles = getRoles(side, trackLabel, peopleOnTrack);
        names.forEach((name, index) => {
          const known = people.get(name) ?? new Set();
          people.set(name, known.add(getPerson(roles[index], trackLabel)));
        });
      }
    }
    // The car and the money are no people.
    const doubles = [...people].filter(([name, { size }]) => size > 1 && name !== "car");
    expect(doubles.map(([name, who]) => [name, ...who])).toEqual([
      // No other doll of a child or a dog is painted.
      ["child", "child", "the child of the family"],
      ["dog", "your dog", "dog"],
    ]);
  });
});
