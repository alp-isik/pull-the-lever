// The words of the result after a vote (client/src/components/play/voteTexts.js).
import { describe, expect, test } from "vitest";
import { describeResults } from "../src/components/play/voteTexts.js";

// A dilemma as the API sends it. Without outcomes it is one from the admin page.
function makeDilemma(outcomes = [null, null]) {
  return {
    id: 7,
    key: null,
    credit: null,
    options: outcomes.map((outcome, position) => ({ id: 11 + position, position, outcome })),
  };
}

const STARTER = makeDilemma(["The stranger is gone.", "The car is gone."]);

// The answer of the server after a pull that this many of all voters picked.
function makeResults(votes, totalVotes, category) {
  const percent = Math.round((votes / totalVotes) * 100);
  const options = [
    { id: 11, votes: totalVotes - votes, percent: 100 - percent },
    { id: 12, votes, percent },
  ];
  return { pickedOptionId: 12, category, totalVotes, options };
}

function describeVote(dilemma, ...results) {
  const { sentence, details } = describeResults(makeResults(...results), dilemma, [dilemma]);
  return [sentence, details];
}

describe("a dilemma that says what each answer did", () => {
  test.each([
    ["mainstream", [95, 100, "mainstream"], "95% would do the same. 100 votes."],
    ["a close call", [50, 100, "closeCall"], "50% would do the same. 100 votes."],
    ["a hot take", [12, 100, "hotTake"], "Only 12% would do the same. 100 votes."],
    ["under 1%", [1, 300, "hotTake"], "Less than 1% would do the same. 300 votes."],
    ["over 99%", [300, 301, "mainstream"], "More than 99% would do the same. 301 votes."],
    ["few votes", [1, 2, "notEnoughData"], "50% would do the same. 2 votes."],
    ["the first vote", [1, 1, "notEnoughData"], "You're the first to answer this one."],
  ])("%s", (name, results, details) => {
    expect(describeVote(STARTER, ...results)).toEqual(["The car is gone.", details]);
  });
});

test("against a friend, so few votes that they tell on the friend are not in the words", () => {
  const { details } = describeResults(makeResults(1, 2, "notEnoughData"), STARTER, [STARTER], true);
  expect(details).toBe("Too few votes to show yet.");
});

describe("a dilemma from the admin page", () => {
  test.each([
    [[95, 100, "mainstream"], "95% of people agree with you.", "100 votes so far."],
    [[12, 100, "hotTake"], "Only 12% of people agree with you. Hot take.", "100 votes so far."],
    [[1, 1, "notEnoughData"], "You're the first to answer this one.", "1 vote so far."],
    [
      [50, 100, "closeCall"],
      "50% agree with you. People are split on this one.",
      "100 votes so far.",
    ],
  ])("%j", (results, sentence, details) => {
    expect(describeVote(makeDilemma(), ...results)).toEqual([sentence, details]);
  });
});

describe("the note after the first question comes back", () => {
  // The dilemma list as the API sends it, with the player's picks.
  function makeList(startAnswer, endAnswer) {
    const options = [
      { id: 11, position: 0 },
      { id: 12, position: 1 },
    ];
    const optionIds = { leave: 11, pull: 12 };
    return [
      { id: 1, key: "classic", options, pickedOptionId: optionIds[startAnswer] ?? null },
      { id: 2, key: null, options, pickedOptionId: 11 },
      { id: 3, key: "classic-again", options, pickedOptionId: optionIds[endAnswer] ?? null },
    ];
  }

  // The note in the result of a vote on the dilemma with this ID.
  function compareWithStart(dilemmas, dilemmaId) {
    const dilemma = dilemmas.find(({ id }) => id === dilemmaId);
    const results = {
      pickedOptionId: dilemma.pickedOptionId ?? 11,
      category: "notEnoughData",
      totalVotes: 2,
      options: dilemma.options.map(({ id }) => ({ id, votes: 1, percent: 50 })),
    };
    return describeResults(results, dilemma, dilemmas).comparison;
  }

  test("says if the answer is the same as at the start", () => {
    expect(compareWithStart(makeList("pull", "pull"), 3)).toBe("Same answer as at the start.");
    expect(compareWithStart(makeList("leave", "leave"), 3)).toBe("Same answer as at the start.");
    expect(compareWithStart(makeList("pull", "leave"), 3)).toBe("You changed your mind.");
    expect(compareWithStart(makeList("leave", "pull"), 3)).toBe("You changed your mind.");
  });

  test("says nothing on other dilemmas, or when one of the two has no answer", () => {
    expect(compareWithStart(makeList("pull", "pull"), 1)).toBeNull();
    expect(compareWithStart(makeList("pull", "pull"), 2)).toBeNull();
    expect(compareWithStart(makeList(null, "pull"), 3)).toBeNull();
    expect(compareWithStart(makeList("pull", null), 3)).toBeNull();
    expect(compareWithStart(makeList("pull", "pull").slice(1), 3)).toBeNull();
  });
});
