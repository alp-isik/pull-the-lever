// The personal verdict on the end screen (client/src/components/play/verdict.js).
import { describe, expect, test } from "vitest";
import starterDilemmas from "../../server/src/db/dilemmas.json" with { type: "json" };
import { getVerdict, TITLES } from "../src/components/play/verdict.js";

const POSITIONS = { leave: 0, pull: 1 };
const ALL_KEYS = starterDilemmas.map((dilemma) => dilemma.key);

// Picks as the summary API sends them, from { "dilemma-key": "leave" or "pull" }.
function toPicks(answers) {
  return Object.entries(answers).map(([key, answer]) => ({
    key,
    pickedPosition: POSITIONS[answer],
  }));
}

// The same answer to every starter dilemma, with some changes.
function answerAll(answer, changes = {}) {
  return toPicks({ ...Object.fromEntries(ALL_KEYS.map((key) => [key, answer])), ...changes });
}

// Answers that fit no title but the last one, "Case by case". One or two changes lead to another title.
function answerPlainly(changes = {}) {
  return answerAll("pull", {
    "grandma-or-baby": "leave",
    "robber-or-boss": "leave",
    "strangers-or-dog": "leave",
    "dogs-or-hater": "leave",
    "mom-shouts": "leave",
    "you-on-the-track": "leave",
    ...changes,
  });
}

// Picks on dilemmas from the admin form.
function customPicks(...answers) {
  return answers.map((answer) => ({ key: null, pickedPosition: POSITIONS[answer] }));
}

// A player who picks the track with fewer people each time. The dogs are not people.
const savesMostPeople = toPicks(
  Object.fromEntries(
    starterDilemmas.map(({ key, doNothing, pullTheLever }) => {
      const killsFewerByPulling = pullTheLever.peopleOnTrack < doNothing.peopleOnTrack;
      return [key, killsFewerByPulling ? "pull" : "leave"];
    }),
  ),
);

// For each title a player who answers all 20 starter dilemmas and gets it.
const TITLE_EXAMPLES = [
  ["Hands off the lever", answerAll("leave")],
  ["Full-time lever puller", answerAll("pull")],
  ["Strictly by the numbers", savesMostPeople],
  ["Absolute legend", answerPlainly({ "strangers-or-dog": "pull", "you-on-the-track": "pull" })],
  ["Certified psycho", answerPlainly({ "stranger-or-money": "leave", "stranger-or-car": "leave" })],
  ["Just here for the crash", answerPlainly({ classic: "leave" })],
  [
    "Toaster lawyer",
    answerPlainly({
      "stranger-or-robot-mom": "leave",
      "hunters-or-robot": "leave",
      "who-is-human": "leave",
    }),
  ],
  ["Not over your ex", answerPlainly({ "stranger-or-car": "leave" })],
  ["Out of the will", answerPlainly({ "mom-shouts": "pull" })],
  ["Robin Hood", answerPlainly({ "robber-or-boss": "pull" })],
  ["Family first", answerPlainly({ "strangers-or-mom": "leave", "grandma-or-baby": "pull" })],
  ["Leader of the pack", answerPlainly({ "dogs-or-hater": "pull" })],
  ["Can't be bought", answerPlainly({ "strangers-or-dog": "pull" })],
  [
    "Hero of the playground",
    answerPlainly({ "old-lady-or-baby": "leave", "firefighter-or-kid": "leave" }),
  ],
  ["Employee of the month", answerPlainly({ "homeless-or-ceo": "leave" })],
  ["Still thinking about it", answerPlainly({ "classic-again": "leave" })],
  ["Does what Mom says", answerPlainly({ "strangers-or-mom": "leave", "mom-shouts": "pull" })],
  ["Mom's bodyguard", answerPlainly({ "strangers-or-mom": "leave" })],
  ["Open to offers", answerPlainly({ "stranger-or-money": "leave" })],
  ["Takes one for the team", answerPlainly({ "you-on-the-track": "pull" })],
  ["Grandma's favorite", answerPlainly({ "grandma-or-baby": "pull" })],
  ["Case by case", answerPlainly()],
];

describe("the verdict title", () => {
  test.each(TITLE_EXAMPLES)("%s", (title, picks) => {
    expect(getVerdict(picks).title).toBe(title);
  });

  test("every title has an example, in the same order", () => {
    expect(TITLE_EXAMPLES.map(([title]) => title)).toEqual(TITLES.map(({ title }) => title));
  });

  // The answers that each of these titles stands for. With the other answer to one of them it is gone.
  test.each([
    [
      "Absolute legend",
      {
        "stranger-or-money": "pull",
        "stranger-or-car": "pull",
        "strangers-or-dog": "pull",
        "you-on-the-track": "pull",
      },
    ],
    [
      "Hero of the playground",
      {
        "old-lady-or-baby": "leave",
        "grandma-or-baby": "leave",
        "firefighter-or-kid": "leave",
      },
    ],
    ["Just here for the crash", { classic: "leave", derail: "pull" }],
    [
      "Toaster lawyer",
      {
        "stranger-or-robot-mom": "leave",
        "hunters-or-robot": "leave",
        "who-is-human": "leave",
      },
    ],
    ["Not over your ex", { "stranger-or-car": "leave", "ex-or-car": "pull" }],
    ["Robin Hood", { "homeless-or-ceo": "pull", "robber-or-boss": "pull" }],
    ["Leader of the pack", { "strangers-or-dog": "leave", "dogs-or-hater": "pull" }],
    [
      "Can't be bought",
      { "stranger-or-money": "pull", "stranger-or-car": "pull", "strangers-or-dog": "pull" },
    ],
    ["Employee of the month", { "homeless-or-ceo": "leave", "robber-or-boss": "leave" }],
    ["Grandma's favorite", { "grandma-or-baby": "pull" }],
  ])("%s needs all its answers", (title, answers) => {
    expect(getVerdict(toPicks(answers)).title).toBe(title);
    for (const [key, answer] of Object.entries(answers)) {
      const other = answer === "pull" ? "leave" : "pull";
      expect(getVerdict(toPicks({ ...answers, [key]: other })).title).not.toBe(title);
    }
  });

  test("the first rule that fits wins", () => {
    // Takes the money, obeys mom, gives himself and saves the dog.
    const picks = toPicks({
      "stranger-or-money": "leave",
      "strangers-or-mom": "leave",
      "mom-shouts": "pull",
      "you-on-the-track": "pull",
      "strangers-or-dog": "leave",
    });
    expect(getVerdict(picks).title).toBe("Does what Mom says");
  });

  test("a player who pulled when mom shouted is not her bodyguard", () => {
    const picks = toPicks({ "strangers-or-mom": "leave", "mom-shouts": "pull" });
    expect(getVerdict(picks).title).toBe("Does what Mom says");
    expect(getVerdict(toPicks({ "strangers-or-mom": "leave" })).title).toBe("Mom's bodyguard");
    expect(getVerdict(toPicks({ "mom-shouts": "leave" })).title).toBeNull();
  });

  test("a psycho keeps both the money and the car, and one of them is not enough", () => {
    const both = { "stranger-or-money": "leave", "stranger-or-car": "leave" };
    expect(getVerdict(toPicks(both)).title).toBe("Certified psycho");
    expect(getVerdict(toPicks({ ...both, "stranger-or-car": "pull" })).title).toBe(
      "Open to offers",
    );
    expect(getVerdict(toPicks({ ...both, "stranger-or-money": "pull" })).title).toBeNull();
  });

  test("out of the will needs mom given up twice, and the player spared", () => {
    const twice = { "strangers-or-mom": "pull", "mom-shouts": "pull" };
    const spared = { "you-on-the-track": "leave" };
    expect(getVerdict(toPicks({ ...twice, ...spared })).title).toBe("Out of the will");
    expect(getVerdict(toPicks({ "strangers-or-mom": "pull", ...spared })).title).toBeNull();
    expect(getVerdict(toPicks({ "mom-shouts": "pull", ...spared })).title).toBeNull();
    expect(getVerdict(toPicks(twice)).title).toBeNull();
    expect(getVerdict(toPicks({ ...twice, "you-on-the-track": "pull" })).title).toBe(
      "Takes one for the team",
    );
  });

  test("never, always and case by case need 5 answers, also from dilemmas without a key", () => {
    expect(getVerdict(customPicks("leave", "leave", "leave", "leave")).title).toBeNull();
    expect(getVerdict(customPicks("pull", "pull", "pull", "pull")).title).toBeNull();
    expect(getVerdict(customPicks("pull", "leave", "pull", "leave")).title).toBeNull();

    const never = customPicks("leave", "leave", "leave", "leave", "leave");
    const always = customPicks("pull", "pull", "pull", "pull", "pull");
    const mixed = customPicks("pull", "leave", "pull", "pull", "pull");
    expect(getVerdict(never).title).toBe("Hands off the lever");
    expect(getVerdict(always).title).toBe("Full-time lever puller");
    expect(getVerdict(mixed)).toEqual({ title: "Case by case", lines: [] });
  });

  test("one pull on a dilemma without a key is enough to not be a never-puller", () => {
    const picks = [...answerAll("leave"), ...customPicks("pull")];
    expect(getVerdict(picks).title).not.toBe("Hands off the lever");
  });
});

describe("the verdict lines", () => {
  test.each([
    // Pulls in general
    [
      {
        classic: "leave",
        derail: "leave",
        "firefighter-or-kid": "leave",
        "homeless-or-ceo": "leave",
        "ex-or-car": "leave",
      },
      ["5 dilemmas, and the lever never moved."],
    ],
    [
      {
        "homeless-or-ceo": "pull",
        "firefighter-or-kid": "pull",
        "ex-or-car": "pull",
        derail: "pull",
        "brother-or-husband": "pull",
      },
      ["5 dilemmas, 5 pulls. The lever needs some oil."],
    ],
    // The bigger group
    [
      {
        "strangers-or-mom": "pull",
        derail: "pull",
        "classic-again": "pull",
        "you-on-the-track": "pull",
        "mom-shouts": "pull",
        "dogs-or-hater": "leave",
      },
      [
        "You saved the bigger group of people every single time: 5 out of 5.",
        "You chose five strangers over your mom, twice. Maybe give her a call.",
        "You'd give your own life for five strangers.",
      ],
    ],
    [
      {
        derail: "pull",
        "classic-again": "pull",
        "ex-or-car": "pull",
      },
      [],
    ],
    // Mom
    [
      { "strangers-or-mom": "leave", "mom-shouts": "pull" },
      ['You kept your mom safe until she shouted "Pull it!". Then you did as you were told.'],
    ],
    [
      { "strangers-or-mom": "pull", "mom-shouts": "leave" },
      ['You chose five strangers over your mom. Then she shouted "Pull it!", and you refused.'],
    ],
    [
      { "strangers-or-mom": "pull", "mom-shouts": "pull" },
      ["You chose five strangers over your mom, twice. Maybe give her a call."],
    ],
    [
      { "strangers-or-mom": "pull" },
      ["You chose five strangers over your mom. Maybe give her a call."],
    ],
    [
      { "strangers-or-mom": "leave", "mom-shouts": "leave" },
      ["You chose your mom over five strangers, even when she told you to pull."],
    ],
    [{ "strangers-or-mom": "leave" }, ["You chose your mom over five strangers."]],
    [
      { classic: "pull", "strangers-or-mom": "leave", "mom-shouts": "leave" },
      [
        "You'll pull to save five people, but not if it costs you your mom. Not even when she shouts.",
      ],
    ],
    [
      { classic: "pull", "strangers-or-mom": "leave" },
      ["You'll pull to save five people, but not if it costs you your mom."],
    ],
    [
      { classic: "leave", "strangers-or-mom": "leave" },
      ["You chose your mom over five strangers."],
    ],
    [{ "mom-shouts": "pull" }, ['Your mom shouted "Pull it!", and you did as you were told.']],
    [{ "mom-shouts": "leave" }, ['Your mom shouted "Pull it!", and you refused.']],
    // The player on the track
    [{ "you-on-the-track": "pull" }, ["You'd give your own life for five strangers."]],
    [
      { "you-on-the-track": "leave" },
      ["With you on the side track, you left the lever alone. Fair enough."],
    ],
    [
      { classic: "pull", "you-on-the-track": "leave" },
      ["One life for five is a fair trade, unless it's yours."],
    ],
    [
      { "strangers-or-mom": "leave", "you-on-the-track": "pull" },
      [
        "You chose your mom over five strangers.",
        "Five strangers can have your life, but not your mom's.",
      ],
    ],
    [
      { "strangers-or-mom": "leave", "mom-shouts": "pull", "you-on-the-track": "pull" },
      [
        'You kept your mom safe until she shouted "Pull it!". Then you did as you were told.',
        "You'd give your own life for five strangers.",
      ],
    ],
    [
      { "strangers-or-mom": "pull", "you-on-the-track": "leave" },
      [
        "You chose five strangers over your mom. Maybe give her a call.",
        "Five strangers can have your mom, but not you.",
      ],
    ],
    [
      { "strangers-or-mom": "pull", "mom-shouts": "leave", "you-on-the-track": "leave" },
      [
        'You chose five strangers over your mom. Then she shouted "Pull it!", and you refused.',
        "With you on the side track, you left the lever alone. Fair enough.",
      ],
    ],
    // Grandma
    [
      { "old-lady-or-baby": "leave", "grandma-or-baby": "pull" },
      ["The baby won against an old lady, but not against your grandma."],
    ],
    [
      { "old-lady-or-baby": "pull", "grandma-or-baby": "leave" },
      ["You saved an old lady you don't know, but not your own grandma. She'll remember this."],
    ],
    [
      { "old-lady-or-baby": "pull", "grandma-or-baby": "pull" },
      ["The baby lost twice: to an old lady, and to your grandma."],
    ],
    [
      { "old-lady-or-baby": "leave", "grandma-or-baby": "leave" },
      ["You chose the baby both times, even over your own grandma."],
    ],
    [{ "grandma-or-baby": "pull" }, ["You chose your grandma over a baby."]],
    [{ "grandma-or-baby": "leave" }, ["You chose a baby over your grandma. She'll remember this."]],
    [{ "old-lady-or-baby": "pull" }, []],
    // The dog, the money, the car and the boss
    [
      {
        "strangers-or-dog": "leave",
        "stranger-or-money": "leave",
        "stranger-or-car": "leave",
        "robber-or-boss": "leave",
      },
      [
        "You chose a million dollars and your ex's car over two strangers.",
        "You chose your dog over two strangers.",
      ],
    ],
    [
      {
        "old-lady-or-baby": "leave",
        "grandma-or-baby": "leave",
        "firefighter-or-kid": "leave",
        "strangers-or-dog": "leave",
      },
      [
        "You saved the baby and the kid from the fire.",
        "You chose the baby both times, even over your own grandma.",
        "You chose your dog over two strangers.",
      ],
    ],
    [
      {
        classic: "pull",
        "mom-shouts": "pull",
        derail: "pull",
        "classic-again": "pull",
        "you-on-the-track": "pull",
        "strangers-or-dog": "leave",
        "stranger-or-money": "leave",
        "stranger-or-car": "leave",
      },
      [
        "You saved the bigger group of people every single time: 5 out of 5.",
        'Your mom shouted "Pull it!", and you did as you were told.',
        "You'd give your own life for five strangers.",
        "You chose your dog, a million dollars and your ex's car over strangers.",
        "The first dilemma came back near the end, and you gave the same answer.",
      ],
    ],
    [
      {
        "strangers-or-dog": "pull",
        "stranger-or-money": "pull",
        "stranger-or-car": "pull",
        "robber-or-boss": "leave",
      },
      [
        "You gave up your dog, a million dollars and your ex's car to save strangers. Your boss is fine.",
      ],
    ],
    [
      { "stranger-or-money": "pull", "stranger-or-car": "pull", "robber-or-boss": "pull" },
      ["You gave up a million dollars and your ex's car to save strangers."],
    ],
    [
      { "strangers-or-dog": "leave", "stranger-or-car": "leave", "robber-or-boss": "pull" },
      ["You chose your dog and your ex's car over strangers. Your boss was not so lucky."],
    ],
    [{ "strangers-or-dog": "leave" }, ["You chose your dog over two strangers."]],
    [{ "stranger-or-car": "pull" }, ["You gave up your ex's car to save a stranger."]],
    [{ "robber-or-boss": "leave" }, []],
    // The car of the ex against a stranger, and then against the ex
    [
      { "stranger-or-car": "pull", "ex-or-car": "leave" },
      ["You gave up your ex's car for a stranger, but not for your ex."],
    ],
    [
      { "stranger-or-car": "leave", "ex-or-car": "pull" },
      ["A stranger was not worth your ex's car. Your ex was."],
    ],
    [
      { "stranger-or-car": "leave", "ex-or-car": "leave" },
      ["You chose your ex's car over a stranger, and then over your ex. It must be a nice car."],
    ],
    [
      { "stranger-or-car": "pull", "ex-or-car": "pull" },
      ["You gave up your ex's car to save a stranger."],
    ],
    [{ "ex-or-car": "pull" }, []],
    // Six dogs
    [
      { "strangers-or-dog": "leave", "dogs-or-hater": "pull" },
      ["You saved all six dogs. It cost three people."],
    ],
    [
      { "strangers-or-dog": "pull", "dogs-or-hater": "leave" },
      ["Six dogs, and you saved none of them. The dog hater says hi."],
    ],
    [
      { "strangers-or-dog": "leave", "dogs-or-hater": "leave" },
      ["You chose your dog over two strangers."],
    ],
    [{ "dogs-or-hater": "pull" }, []],
    // What another line tells already is not in the list of things.
    [
      {
        "strangers-or-dog": "leave",
        "dogs-or-hater": "pull",
        "stranger-or-money": "leave",
        "stranger-or-car": "pull",
        "ex-or-car": "leave",
      },
      [
        "You saved all six dogs. It cost three people.",
        "You gave up your ex's car for a stranger, but not for your ex.",
        "You chose a million dollars over a stranger.",
      ],
    ],
    // The first question again
    [
      { classic: "leave", "classic-again": "pull" },
      ["The first dilemma came back near the end, and you changed your mind."],
    ],
    [
      { classic: "pull", "classic-again": "pull" },
      ["The first dilemma came back near the end, and you gave the same answer."],
    ],
    [{ classic: "pull" }, []],
    [{ "classic-again": "pull" }, []],
    // The robots
    [
      {
        "stranger-or-robot-mom": "leave",
        "hunters-or-robot": "leave",
        "who-is-human": "leave",
        classic: "pull",
      },
      [
        "A stranger, two hunters and a human are gone. Every robot in this game is fine.",
        "Only one of the two humans had tears. You saved the other one.",
      ],
    ],
    [
      {
        "stranger-or-robot-mom": "leave",
        "hunters-or-robot": "leave",
        "who-is-human": "pull",
      },
      [],
    ],
    [{ "stranger-or-robot-mom": "leave", "hunters-or-robot": "leave" }, []],
    // Two who say that they are the human, and only the one on the main track has tears
    [
      { "who-is-human": "leave" },
      ["Only one of the two humans had tears. You saved the other one."],
    ],
    [{ "who-is-human": "pull" }, []],
  ])("%j", (answers, lines) => {
    expect(getVerdict(toPicks(answers)).lines).toEqual(lines);
  });

  test("a player who saves the most people does so 6 times", () => {
    expect(getVerdict(savesMostPeople).lines[0]).toBe(
      "You saved the bigger group of people every single time: 6 out of 6.",
    );
  });

  test("shows at most 5 lines, the most telling first", () => {
    const { lines } = getVerdict(answerAll("pull"));
    expect(lines).toEqual([
      "20 dilemmas, 20 pulls. The lever needs some oil.",
      "You chose five strangers over your mom, twice. Maybe give her a call.",
      "You'd give your own life for five strangers.",
      "The baby lost twice: to an old lady, and to your grandma.",
      "You gave up your dog, a million dollars and your ex's car to save strangers.",
    ]);
  });

  test("a player who never pulled gets lines about doing nothing", () => {
    expect(getVerdict(answerAll("leave")).lines).toEqual([
      "20 dilemmas, and the lever never moved.",
      'Your mom shouted "Pull it!". You still did nothing.',
      "With you on the side track, doing nothing was suddenly a very good plan.",
      "Your grandma was on the main track. You stood next to the lever and watched.",
      "Nothing happened to your dog, a million dollars, your ex's car and your boss. You can't take the credit.",
    ]);
  });

  test("a player who never pulled gets only lines about dilemmas they answered", () => {
    const habit = "5 dilemmas, and the lever never moved.";
    const others = Object.fromEntries(
      ["derail", "ex-or-car", "firefighter-or-kid", "homeless-or-ceo"].map((key) => [key, "leave"]),
    );
    for (const [key, line] of [
      ["strangers-or-mom", "Your mom is fine, and you didn't lift a finger."],
      ["strangers-or-dog", "Nothing happened to your dog. You can't take the credit."],
      ["who-is-human", "The human cried real tears. The lever still didn't move."],
    ]) {
      expect(getVerdict(toPicks({ ...others, [key]: "leave" })).lines).toEqual([habit, line]);
    }
  });

  // "You chose your dog" is for a player who also pulled, and the lines about doing nothing are for
  // one who never did. This tries every run of 5 or more dilemmas in the game.
  test("the same answer to everything never gets a line that is not true for it", () => {
    for (let count = 5; count <= ALL_KEYS.length; count += 1) {
      for (let start = 0; start + count <= ALL_KEYS.length; start += 1) {
        const keys = ALL_KEYS.slice(start, start + count);
        const getLines = (answer) =>
          getVerdict(toPicks(Object.fromEntries(keys.map((key) => [key, answer])))).lines.join(" ");
        expect(getLines("leave")).not.toMatch(/You (chose|saved|kept|gave|pull)|changed your mind/);
        expect(getLines("pull")).not.toMatch(
          /You chose your (mom|dog|boss|ex)|refused|nothing|never|not when|changed your mind/,
        );
      }
    }
  });

  test("the line of the title comes first, and then a changed mind before the things", () => {
    const answers = { classic: "leave", derail: "pull", "stranger-or-car": "pull" };
    const pulledToDerail =
      "You didn't pull to save five people, but you did pull to derail a trolley.";
    const gaveUpCar = "You gave up your ex's car to save a stranger.";
    expect(getVerdict(toPicks({ ...answers, "classic-again": "pull" }))).toEqual({
      title: "Just here for the crash",
      lines: [
        pulledToDerail,
        "The first dilemma came back near the end, and you changed your mind.",
        gaveUpCar,
      ],
    });
    expect(getVerdict(toPicks({ ...answers, "classic-again": "leave" })).lines).toEqual([
      pulledToDerail,
      gaveUpCar,
      "The first dilemma came back near the end, and you gave the same answer.",
    ]);
  });

  test("a psycho hears about the money and the car once", () => {
    const { title, lines } = getVerdict(
      answerPlainly({ "stranger-or-money": "leave", "stranger-or-car": "leave" }),
    );
    expect(title).toBe("Certified psycho");
    expect(lines[0]).toBe("You chose a million dollars and your ex's car over two strangers.");
    expect(lines.slice(1).join(" ")).not.toMatch(/million|car/);
  });

  test("says nothing without an answer to a starter dilemma", () => {
    expect(getVerdict([])).toEqual({ title: null, lines: [] });
    expect(getVerdict(customPicks("pull", "leave", "leave"))).toEqual({ title: null, lines: [] });
  });

  test("the boss is told once when the title is about the boss", () => {
    const employee = { "homeless-or-ceo": "leave", "robber-or-boss": "leave" };
    expect(getVerdict(toPicks({ ...employee, "stranger-or-car": "pull" }))).toEqual({
      title: "Employee of the month",
      lines: [
        "You saved your boss and a rich CEO. Somebody wants that promotion.",
        "You gave up your ex's car to save a stranger.",
      ],
    });
    const thief = { "homeless-or-ceo": "pull", "robber-or-boss": "pull" };
    expect(getVerdict(toPicks({ ...thief, "stranger-or-car": "leave" }))).toEqual({
      title: "Robin Hood",
      lines: [
        "You saved a homeless man and a robber. A rich CEO and your boss paid for it.",
        "You chose your ex's car over a stranger.",
      ],
    });
  });

  // The first line of each title: it explains the title, also in the shared text. "Case by case" has none.
  const EXPLAINING_LINES = {
    "Hands off the lever": /^\d+ dilemmas, and the lever never moved/,
    "Full-time lever puller": /^\d+ dilemmas, \d+ pulls/,
    "Strictly by the numbers": /^You saved the bigger group of people every single time/,
    "Absolute legend": /^You'd give your own life|^Five strangers can have your life/,
    "Certified psycho": /^You chose a million dollars and your ex's car/,
    "Just here for the crash": /^You didn't pull to save five people, but you did pull to derail/,
    "Toaster lawyer": /^A stranger, two hunters and a human are gone/,
    "Not over your ex": /^A stranger was not worth your ex's car\. Your ex was\./,
    "Out of the will": /^You chose five strangers over your mom, twice/,
    "Robin Hood": /^You saved a homeless man and a robber/,
    "Family first": /^You chose your mom over five|^You'll pull .* not if it costs you your mom/,
    "Leader of the pack": /^You saved all six dogs/,
    "Can't be bought": /^You gave up .*a million dollars/,
    "Hero of the playground": /^You saved the baby and the kid from the fire/,
    "Employee of the month": /^You saved your boss and a rich CEO/,
    "Still thinking about it":
      /^The first dilemma came back near the end, and you changed your mind/,
    "Does what Mom says": /^You kept your mom safe until she shouted/,
    "Mom's bodyguard": /^You chose your mom over five|^You'll pull .* not if it costs you your mom/,
    "Open to offers": /^You chose .*a million dollars/,
    "Takes one for the team": /^You'd give your own life/,
    "Grandma's favorite": /^You chose your grandma|not against your grandma|^The baby lost twice/,
  };

  test("the first line explains the title, for each title but the last one", () => {
    const titles = TITLES.map(({ title }) => title);
    expect([...Object.keys(EXPLAINING_LINES), "Case by case"]).toEqual(titles);
    for (const [title, picks] of TITLE_EXAMPLES.slice(0, -1)) {
      expect(getVerdict(picks).lines[0]).toMatch(EXPLAINING_LINES[title]);
    }
  });

  // Every player who answers all 20 gets a title, 3 to 5 different lines, and first the one that explains the title.
  // The dilemma that is not here, the brother or his husband, changes no title and no line, except by the habit.
  test("every mix of answers gives a title and 3 to 5 lines, the explaining one first", () => {
    const keys = [
      "classic",
      "old-lady-or-baby",
      "grandma-or-baby",
      "who-is-human",
      "strangers-or-dog",
      "stranger-or-money",
      "stranger-or-car",
      "ex-or-car",
      "dogs-or-hater",
      "robber-or-boss",
      "homeless-or-ceo",
      "firefighter-or-kid",
      "strangers-or-mom",
      "mom-shouts",
      "derail",
      "you-on-the-track",
      "classic-again",
    ];
    // The only mixes of the robot questions that differ: every robot saved, or not.
    const robotAnswers = [{}, { "hunters-or-robot": "pull" }];
    const isRight = ({ title, lines }) =>
      title !== null &&
      lines.length >= 3 &&
      lines.length <= 5 &&
      new Set(lines).size === lines.length &&
      (title === "Case by case" || EXPLAINING_LINES[title].test(lines[0]));

    const wrong = [];
    for (let mix = 0; mix < 2 ** keys.length; mix += 1) {
      const changes = Object.fromEntries(
        keys.map((key, index) => [key, (mix >> index) % 2 === 1 ? "pull" : "leave"]),
      );
      for (const robots of robotAnswers) {
        const verdict = getVerdict(answerAll("leave", { ...changes, ...robots }));
        if (!isRight(verdict)) {
          wrong.push(verdict);
        }
      }
    }
    expect(wrong).toEqual([]);
    // More than 260,000 games: a slow computer needs more than the usual 5 seconds.
  }, 30000);
});
