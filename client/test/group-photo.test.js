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

// How many dolls the trolley leaves when it takes the track with the most people each time.
const getMostPeople = ({ doNothing, pullTheLever }) =>
  pullTheLever.peopleOnTrack > doNothing.peopleOnTrack ? "pull" : "leave";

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
  "stranger-or-money",
  "stranger-or-car",
  "ex-or-car",
  "stranger-or-robot-mom",
  "brother-or-husband",
  "strangers-or-dog",
  "dogs-or-hater",
  "mom-shouts",
  "you-on-the-track",
]);

const ROBOT_KEYS = ["stranger-or-robot-mom", "hunters-or-robot"];

describe("who is on the photo", () => {
  test("the same dolls and things as on the picked tracks", () => {
    expect(
      getNames([
        pickCustom("3 helpers", 3),
        pickStarter("strangers-or-dog", "pull"),
        pickStarter("stranger-or-car", "pull"),
        pickCustom("3 strangers", 3, 1),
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
    [
      "only the robot",
      [pickStarter("stranger-or-robot-mom", "pull")],
      "You hit a\u00a0robot.",
      null,
    ],
    [
      "a person and two robots",
      [pickCustom("1 person", 1), ...ROBOT_KEYS.map((key) => pickStarter(key, "pull"))],
      "You hit 1 person and 2 robots.",
      null,
    ],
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
      main: "You hit 25 people, a\u00a0dog, a\u00a0robot and yourself.",
      more: "Also your ex's car twice and a million dollars.",
    });
    expect(getBoard(playGame([]))).toEqual({
      main: "You hit 43 people and 5 dogs.",
      more: "The money is fine.",
    });
  });

  test("on the shared picture, the player speaks", () => {
    expect(getBoard(MIXED_GAME, "me")).toEqual({
      main: "I hit 25 people, a\u00a0dog, a\u00a0robot and myself.",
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
    "the most people": starterDilemmas.map((dilemma) =>
      pickStarter(dilemma.key, getMostPeople(dilemma)),
    ),
    "the fewest people": starterDilemmas.map((dilemma) =>
      pickStarter(dilemma.key, getMostPeople(dilemma) === "pull" ? "leave" : "pull"),
    ),
    "20 people, a car and money": [
      ...Array.from({ length: 4 }, () => pickCustom("5 people", 5)),
      ...["stranger-or-money", "stranger-or-car"].map((key) => pickStarter(key, "pull")),
    ],
    "5 dogs": [pickStarter("dogs-or-hater", "leave")],
    "the passengers and the player": ["derail", "you-on-the-track", "stranger-or-car"].map((key) =>
      pickStarter(key, "pull"),
    ),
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

  const isTram = ({ name }) => name.startsWith("tram/");
  const isThing = ({ name }) => name.startsWith("things/");
  const getBottom = ({ y, height }) => y + height;

  test.each(Object.keys(GAMES))("%s: next to the group, tram and car are whole", (name) => {
    for (const size of SIZES.filter(({ width }) => width >= 700)) {
      const { toys } = getPhotoLayout({ hits: getHits(GAMES[name]), ...size });
      const tram = toys.find(isTram);
      expect(tram.x).toBeGreaterThanOrEqual(size.width * 0.04);
      const wreck = toys.find((toy) => toy.name === "things/car-wreck");
      const dolls = toys.filter(({ isDoll }) => isDoll);
      if (wreck && dolls.length > 0) {
        expect(wreck.x).toBeGreaterThan(Math.max(...dolls.map(({ x, width }) => x + width)));
        expect(wreck.x + wreck.width).toBeLessThanOrEqual(size.width * 0.96);
      }
    }
  });

  test.each(Object.keys(GAMES))("%s: on a phone, the things lie clear of the feet", (name) => {
    for (const size of SIZES.filter(({ width }) => width < 700)) {
      const { toys, tag } = getPhotoLayout({ hits: getHits(GAMES[name]), ...size });
      const feet = Math.max(0, tag?.y ?? 0, ...toys.filter(({ isDoll }) => isDoll).map(getBottom));
      const things = toys.filter(isThing);
      expect(things.filter(({ y }) => feet > 0 && y < feet)).toEqual([]);
      const [first, second] = things.toSorted((a, b) => a.x - b.x);
      if (second && feet > 0) {
        expect(first.x + first.width).toBeLessThanOrEqual(second.x + 1);
      }
    }
  });

  test.each(Object.keys(GAMES))("%s: on a phone, the sun is over no tower", (name) => {
    // The two towers of the land, in scene units: the middle of each, and half of its width with some air.
    const TOWERS = [
      { x: 535, half: 20 },
      { x: 1126, half: 35 },
    ];
    for (const width of [320, 360, 375, 390, 412, 430]) {
      for (const height of [300, 360, 440]) {
        const size = { width, height, boardWidth: width - 40, boardHeight: 124 };
        const { sky, land } = getPhotoLayout({ hits: getHits(GAMES[name]), ...size });
        const unit = land.height / 272;
        const sun = sky.light;
        expect(sun.x).toBeGreaterThan(width * 0.03);
        for (const { x, half } of TOWERS) {
          const middle = land.xs[1].x + x * unit;
          const isBeside = sun.x + sun.width < middle - half * unit || sun.x > middle + half * unit;
          expect(isBeside, `${width} x ${height}, tower ${x}`).toBe(true);
        }
      }
    }
  });

  test("the passengers and the player are as tall as the same people with ropes", () => {
    const getHeights = (isTied) => {
      const hits = getHits([
        pickStarter("derail", "pull"),
        pickStarter("you-on-the-track", "pull"),
      ]);
      const { toys } = getPhotoLayout({
        hits: hits.map((hit) => ({ ...hit, isTied })),
        ...SIZES[0],
      });
      const dolls = toys.filter(({ isDoll }) => isDoll);
      return dolls.map(({ height }) => Math.round(height * 100)).sort();
    };
    expect(getHeights(false)).toEqual(getHeights(true));
  });

  test.each(Object.keys(GAMES))("%s: a dog, a baby or a child stands in the front row", (name) => {
    for (const size of SIZES) {
      const { toys } = getPhotoLayout({ hits: getHits(GAMES[name]), ...size });
      const dolls = toys.filter(({ isDoll }) => isDoll);
      const front = Math.max(...dolls.map(getBottom));
      const small = dolls.filter((doll) => /\/(dog|baby|child)\//.test(doll.name));
      expect(small.filter((doll) => getBottom(doll) < front - 1)).toEqual([]);
    }
  });

  test("a doll never stands right next to the same doll", () => {
    const games = ["a mixed game", "every lever left", "every lever pulled", "the most people"];
    for (const picks of games.map((name) => GAMES[name])) {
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

  test("a board as high as the photo leaves no room for anybody", () => {
    const size = { width: 295, height: 544, boardWidth: 255, boardHeight: 560 };
    expect(getPhotoLayout({ hits: getHits(MIXED_GAME), ...size })).toBe(null);
  });

  test("only a player who was hit gets the tag", () => {
    const hasTag = (picks) => getPhotoLayout({ hits: getHits(picks), ...SIZES[0] }).tag !== null;
    expect(hasTag(MIXED_GAME)).toBe(true);
    expect(hasTag(playGame([]))).toBe(false);
  });
});

describe("the description for screen readers", () => {
  test("names the people of the player before the biggest groups, and never as strangers", () => {
    const keys = ["ex-or-car", "brother-or-husband", "strangers-or-dog", "grandma-or-baby"];
    const own = keys.map((key) => pickStarter(key, key === "strangers-or-dog" ? "pull" : "leave"));
    const others = [pickStarter("brother-or-husband", "pull"), pickStarter("classic", "leave")];
    const mom = ["strangers-or-mom", "mom-shouts"].map((key) => pickStarter(key, "pull"));
    expect(describePhoto(getHits([...own, ...others, ...mom]))).toBe(
      "A group photo of everyone you hit, standing in rows with X eyes: your mom twice, your ex, " +
        "your brother, your dog, your grandma, your brother's husband and 5 strangers.",
    );
  });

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
      ...["Dad", "1 who begs", "You", "2 dogs", "5 people", "The ex", "A brother", "His husband"],
      "1 dog hater",
    ];
    const hits = getHits(labels.map((label) => pickCustom(label, 5)));
    expect(describePhoto(hits)).not.toMatch(/undefined|NaN/);
  });
});
