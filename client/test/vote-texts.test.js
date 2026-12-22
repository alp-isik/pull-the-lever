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
function makeResults(votes, totalVotes, category, isEarlierVote = false) {
  const percent = Math.round((votes / totalVotes) * 100);
  const options = [
    { id: 11, votes: totalVotes - votes, percent: 100 - percent },
    { id: 12, votes, percent },
  ];
  return { pickedOptionId: 12, category, totalVotes, options, isEarlierVote };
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
    ["the first vote", [1, 1, "notEnoughData"], "You are the first to answer this one."],
    [
      "an earlier vote",
      [12, 100, "hotTake", true],
      "You answered this one before, so your first pick counts.",
    ],
  ])("%s", (name, results, details) => {
    expect(describeVote(STARTER, ...results)).toEqual(["The car is gone.", details]);
  });
});

describe("a dilemma from the admin page", () => {
  test.each([
    [[95, 100, "mainstream"], "95% of people agree with you.", "100 votes so far."],
    [[12, 100, "hotTake"], "Only 12% of people agree with you. Hot take.", "100 votes so far."],
    [[1, 1, "notEnoughData"], "You are the first to answer this one.", "1 vote so far."],
    [
      [50, 100, "closeCall", true],
      "50% agree with you. People are split on this one.",
      "100 votes so far. You answered this one before, so your first pick counts.",
    ],
  ])("%j", (results, sentence, details) => {
    expect(describeVote(makeDilemma(), ...results)).toEqual([sentence, details]);
  });
});
