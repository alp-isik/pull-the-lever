// The group photo on the end screen: who is on it (hits.js), the words of its board and its description
// (photoText.js), and where everyone stands (photoLayout.js).
import { describe, expect, test } from "vitest";
import starterDilemmas from "../../server/src/db/dilemmas.json" with { type: "json" };
import { getHits } from "../src/components/photo/hits.js";
import { BOARD_BOTTOM, getPhotoLayout } from "../src/components/photo/photoLayout.js";
import { describePhoto, getBoardText } from "../src/components/photo/photoText.js";

// The pick of one track of a starter dilemma, as the summary API sends it.
function pickStarter(key, answer) {
  const { doNothing, pullTheLever } = starterDilemmas.find((dilemma) => dilemma.key === key);
  const track = answer === "leave" ? doNothing : pullTheLever;
  return { key, pickedPosition: answer === "leave" ? 0 : 1, ...track };
}

// A pick on a dilemma from the admin form.
function pickCustom(trackLabel, peopleOnTrack, pickedPosition = 0) {
  return { key: null, pickedPosition, trackLabel, peopleOnTrack };
}

const getNames = (picks) => getHits(picks).map(({ name }) => name);
const getBoard = (picks, voice = "you") => getBoardText(picks, getHits(picks), voice);

// A whole game with the lever pulled in these dilemmas.
function playGame(pulledKeys) {
  return starterDilemmas.map(({ key }) =>
    pickStarter(key, pulledKeys.includes(key) ? "pull" : "leave"),
  );
}

// Pulls for the dog, the money, the car both times and the boss, for mom when she shouts, and for the player.
const MIXED_GAME = playGame([
  "classic",
  "grandma-or-baby",
  "robber-or-boss",
  "homeless-or-ceo",
  "workers-or-teenager",
  "stranger-or-money",
  "stranger-or-car",
  "ex-or-car",
  "family-or-strangers",
  "brother-or-husband",
  "strangers-or-dog",
  "dogs-or-hater",
  "one-begs",
  "mom-shouts",
  "you-on-the-track",
]);

describe("who is on the photo", () => {
  test("the same dolls and things as on the picked tracks", () => {
    expect(
      getNames([
        pickCustom("3 helpers", 3),
        pickStarter("strangers-or-dog", "pull"),
        pickStarter("stranger-or-car", "pull"),
        pickStarter("three-or-three", "pull"),
      ]),
    ).toEqual(["teacher", "nurse", "firefighter", "dog", "car", "doll-6", "doll-5", "doll-4"]);
  });

  test("only the player at the lever and the passengers have no rope", () => {
    const isTied = (pick) => getHits([pick]).map((hit) => hit.isTied);
    expect(isTied(pickStarter("you-on-the-track", "pull"))).toEqual([false]);
    expect(isTied(pickStarter("derail", "pull"))).toEqual([false, false]);
    expect(isTied(pickStarter("derail", "leave"))).toEqual([true, true, true]);
  });
});

describe("the board", () => {
  test.each([
    ["1 person", [pickCustom("1 person", 1)], "You hit 1 person.", null],
    ["2 people", [pickCustom("2 people", 2)], "You hit 2 people.", null],
    ["only a dog", [pickStarter("strangers-or-dog", "pull")], "You hit a\u00a0dog.", null],
    ["2 dogs", [pickCustom("2 dogs", 2)], "You hit 2 dogs.", null],
    ["only the player", [pickStarter("you-on-the-track", "pull")], "You hit yourself.", null],
    [
      "a person and the player",
      [pickCustom("1 person", 1), pickStarter("you-on-the-track", "pull")],
      "You hit 1 person and yourself.",
      null,
    ],
    [
      "people and the money",
      [pickCustom("3 people", 3), pickStarter("stranger-or-money", "pull")],
      "You hit 3 people.",
      "Also a million dollars.",
    ],
    [
      "one thing, and nobody else",
      [pickStarter("stranger-or-car", "pull")],
      "You hit your ex's car.",
      "Nobody got hurt.",
    ],
    [
      "the car of the ex both times",
      [pickStarter("stranger-or-car", "pull"), pickStarter("ex-or-car", "pull")],
      "You hit your ex's car twice.",
      "Nobody got hurt.",
    ],
    [
      "the car of the ex and another one",
      [pickStarter("ex-or-car", "pull"), pickCustom("A car", 1)],
      "You hit 2 cars.",
      "Nobody got hurt.",
    ],
    [
      "both things, and nobody else",
      [pickStarter("stranger-or-car", "pull"), pickStarter("stranger-or-money", "pull")],
      "You hit your ex's car and a million dollars.",
      "Nobody got hurt.",
    ],
    [
      "things from the admin form",
      [pickCustom("A car", 1), pickCustom("Red car", 1), pickCustom("Bag of money", 1)],
      "You hit 2 cars and a bag of money.",
      "Nobody got hurt.",
    ],
    [
      "the money was spared",
      [pickStarter("stranger-or-money", "leave"), pickStarter("stranger-or-car", "leave")],
      "You hit 2 people.",
      "The money is fine.",
    ],
    [
      "only the car was spared",
      [pickStarter("stranger-or-car", "leave")],
      "You hit 1 person.",
      "Your ex's car is fine.",
    ],
    [
      "the ex, and not the car",
      [pickStarter("ex-or-car", "leave")],
      "You hit 1 person.",
      "Your ex's car is fine.",
    ],
    [
      "one thing was hit and the other one spared",
      [pickStarter("stranger-or-money", "leave"), pickStarter("stranger-or-car", "pull")],
      "You hit 1 person.",
      "Also your ex's car.",
    ],
    ["nothing at all", [], "You hit nobody.", null],
  ])("%s", (name, picks, main, more) => {
    expect(getBoard(picks)).toEqual({ main, more });
  });

  test("a whole game", () => {
    expect(getBoard(MIXED_GAME)).toEqual({
      main: "You hit 32 people, a\u00a0dog and yourself.",
      more: "Also your ex's car twice and a million dollars.",
    });
    expect(getBoard(playGame([]))).toEqual({
      main: "You hit 51 people and 5 dogs.",
      more: "The money is fine.",
    });
  });

  test("on the shared picture, the player speaks", () => {
    expect(getBoard(MIXED_GAME, "me")).toEqual({
      main: "I hit 32 people, a\u00a0dog and myself.",
      more: "Also my ex's car twice and a million dollars.",
    });
    expect(getBoard([pickStarter("stranger-or-car", "leave")], "me").more).toBe(
      "My ex's car is fine.",
    );
  });
});

describe("the places on the photo", () => {
  // The photo on a laptop, a big screen, a phone and a phone on its side, and the shared picture.
  const SIZES = [
    { width: 1408, height: 459, boardWidth: 534, boardHeight: 101 },
    { width: 1536, height: 544, boardWidth: 534, boardHeight: 101 },
    { width: 440, height: 440, boardWidth: 400, boardHeight: 124 },
    { width: 320, height: 300, boardWidth: 280, boardHeight: 145 },
    { width: 812, height: 272, boardWidth: 534, boardHeight: 101 },
    { width: 1200, height: 534, boardWidth: 640, boardHeight: 122 },
  ];
  const GAMES = {
    "a mixed game": MIXED_GAME,
    "every lever left": playGame([]),
    "every lever pulled": playGame(starterDilemmas.map(({ key }) => key)),
    "one person": [pickCustom("1 person", 1)],
    "one car": [pickStarter("stranger-or-car", "pull")],
  };

  test.each(Object.keys(GAMES))("%s: everyone is there, and nobody is cut off", (name) => {
    const hits = getHits(GAMES[name]);
    // The car of the ex shows once, also when the trolley hit it twice.
    const count = hits.length - (hits.filter((hit) => hit.name === "car").length === 2 ? 1 : 0);
    for (const size of SIZES) {
      const { toys } = getPhotoLayout({ hits, ...size });
      const dolls = toys.filter(({ isDoll }) => isDoll);
      const things = toys.filter((toy) => toy.name.startsWith("things/"));
      expect(dolls.length + things.length).toBe(count);
      for (const { x, y, width, height } of [...dolls, ...things]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + width).toBeLessThanOrEqual(size.width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y + height).toBeLessThan(size.height);
      }
    }
  });

  test.each(Object.keys(GAMES))("%s: the board hides nobody and nothing", (name) => {
    const hidden = SIZES.flatMap((size) => {
      const boardTop = size.height - BOARD_BOTTOM - size.boardHeight;
      const boardLeft = (size.width - size.boardWidth) / 2;
      return getPhotoLayout({ hits: getHits(GAMES[name]), ...size })
        .toys.filter((toy) => /dolls|things/.test(toy.name))
        .filter(({ y, height }) => y + height > boardTop + 2)
        .filter(({ x, width }) => x + width > boardLeft && x < boardLeft + size.boardWidth)
        .map((toy) => `${toy.name} at ${size.width} px`);
    });
    expect(hidden).toEqual([]);
  });

  test("a doll never stands right next to the same doll", () => {
    for (const picks of [MIXED_GAME, playGame([])]) {
      for (const size of SIZES) {
        const dolls = getPhotoLayout({ hits: getHits(picks), ...size }).toys.filter(
          ({ isDoll }) => isDoll,
        );
        const pairs = dolls.slice(1).map((doll, index) => [dolls[index], doll]);
        const doubles = pairs.filter(
          ([left, right]) =>
            left.name === right.name &&
            Math.abs(left.y + left.height - right.y - right.height) < 1 &&
            Math.abs(left.x - right.x) < left.width * 1.5,
        );
        expect(doubles).toEqual([]);
      }
    }
  });

  test("the car of the ex is one wreck after two hits, and any other car is one more", () => {
    const countWrecks = (picks) =>
      getPhotoLayout({ hits: getHits(picks), ...SIZES[0] }).toys.filter(
        ({ name }) => name === "things/car-wreck",
      ).length;
    const bothHits = [pickStarter("stranger-or-car", "pull"), pickStarter("ex-or-car", "pull")];
    expect(countWrecks(bothHits)).toBe(1);
    expect(countWrecks([...bothHits, pickCustom("A car", 1)])).toBe(2);
  });

  test("only a player who was hit gets the tag", () => {
    const hasTag = (picks) => getPhotoLayout({ hits: getHits(picks), ...SIZES[0] }).tag !== null;
    expect(hasTag(MIXED_GAME)).toBe(true);
    expect(hasTag(playGame([]))).toBe(false);
  });
});

describe("the description for screen readers", () => {
  test("says who stands there, the biggest groups first", () => {
    const picks = [
      pickStarter("old-lady-or-baby", "leave"),
      pickCustom("3 prisoners", 3, 1),
      pickStarter("strangers-or-mom", "leave"),
      pickStarter("stranger-or-car", "pull"),
      pickStarter("you-on-the-track", "pull"),
    ];
    expect(describePhoto(getHits(picks))).toBe(
      "A group photo of everyone you hit, standing in rows with X eyes: you, 5 strangers, " +
        "3 prisoners and 1 old lady. Next to them, broken: your ex's car.",
    );
  });

  test("without a doll, it names the things", () => {
    expect(describePhoto(getHits([pickStarter("stranger-or-money", "pull")]))).toBe(
      "A photo of a million dollars, broken.",
    );
  });

  test("knows a word for every doll that a label can bring", () => {
    const labels = [
      ...["Man who tied them", "Selfie taker", "Influencer", "1 worker", "A baby", "A kid"],
      ...["Teenager", "Prisoner", "Robber", "Doctor", "Scientist", "Helpers", "Homeless man"],
      ...["CEO", "Your boss", "Pregnant woman", "Grandma", "Old lady", "Family of 5", "Mom"],
      ...["Dad", "1 who begs", "You", "2 dogs", "5 people"],
    ];
    const hits = getHits(labels.map((label) => pickCustom(label, 5)));
    expect(describePhoto(hits)).not.toMatch(/undefined|NaN/);
  });
});
