// What the Play page says after a vote: the result in words, or why the vote failed.
import { countWord } from "../words.js";
import { formatPercentAtStart, formatSmallPercent } from "./percent.js";
import { END_KEY, START_KEY } from "./playerAnswers.js";

const FIRST_VOTE_NOTE = "You're the first to answer this one.";
const HIDDEN_SPLIT_NOTE = "Too few votes to show yet.";

// The vote result of one option, or null before the vote.
export function findOptionResult(results, optionId) {
  if (!results) {
    return null;
  }
  return results.options.find((option) => option.id === optionId);
}

// The server sorts the pick into a category, so the Play page and the end screen always agree.
// pickedResult: the vote result of the player's pick. Only a hot take can round to 0%, and only
// a mainstream pick to 100% while another option has votes.
function describeAgreement(category, pickedResult, totalVotes) {
  if (totalVotes <= 1) {
    return FIRST_VOTE_NOTE;
  }
  const agreePercent = formatPercentAtStart(pickedResult.percent, pickedResult.votes, totalVotes);
  if (category === "notEnoughData") {
    return `${agreePercent} agree with you so far. It's too early to call.`;
  }
  if (category === "mainstream") {
    return `${agreePercent} of people agree with you.`;
  }
  if (category === "hotTake") {
    const smallPercent = formatSmallPercent(pickedResult.percent, pickedResult.votes);
    return `${smallPercent} of people agree with you. Hot take.`;
  }
  return `${agreePercent} agree with you. People are split on this one.`;
}

// The small line under the line that says what the answer did: "Only 12% would do the same. 340 votes." It is one
// row on a small phone.
function describeOthers({ category, totalVotes }, pickedResult) {
  if (totalVotes <= 1) {
    return FIRST_VOTE_NOTE;
  }
  const agreePercent =
    category === "hotTake"
      ? formatSmallPercent(pickedResult.percent, pickedResult.votes)
      : formatPercentAtStart(pickedResult.percent, pickedResult.votes, totalVotes);
  return `${agreePercent} would do the same. ${countWord(totalVotes, "vote", "votes")}.`;
}

// The small line under the sentence that says how many agree.
function describeVotes({ totalVotes }) {
  return `${countWord(totalVotes, "vote", "votes")} so far.`;
}

// The position of the player's pick in a dilemma from the dilemma list, or null without a pick.
function findPickedPosition(dilemma) {
  const option = dilemma?.options.find(({ id }) => id === dilemma.pickedOptionId);
  return option ? option.position : null;
}

// After the vote on the starter dilemma that asks the first one again: does the player still give the
// same answer? null for every other dilemma, and when the first one has no answer.
// dilemma: the one of the vote, out of dilemmas: the list from the server, with the player's picks.
function compareWithStart(dilemma, dilemmas) {
  if (dilemma.key !== END_KEY) {
    return null;
  }
  const startPosition = findPickedPosition(dilemmas.find(({ key }) => key === START_KEY));
  const endPosition = findPickedPosition(dilemma);
  if (startPosition === null || endPosition === null) {
    return null;
  }
  return startPosition === endPosition ? "Same answer as at the start." : "You changed your mind.";
}

// The result of a vote in words, as a big sentence and a small line below it. A starter dilemma says what the
// pick did, and below it how many would do the same. Any other one says how many agree, and below it the
// number of votes. Then two parts that are often null: if the answer is the same as at the start, and who
// thought of the dilemma.
// isSplitHidden: see doesSplitTellOnFriend in friend/gameAgainstFriend.js. Only a starter dilemma is in the link of a
// friend, so its sentence says nothing about the votes.
export function describeResults(results, dilemma, dilemmas, isSplitHidden = false) {
  const { category, pickedOptionId, totalVotes } = results;
  const pickedResult = findOptionResult(results, pickedOptionId);
  const { outcome } = dilemma.options.find(({ id }) => id === pickedOptionId);
  const details = outcome ? describeOthers(results, pickedResult) : describeVotes(results);
  return {
    sentence: outcome ?? describeAgreement(category, pickedResult, totalVotes),
    details: isSplitHidden ? HIDDEN_SPLIT_NOTE : details,
    comparison: compareWithStart(dilemma, dilemmas),
    credit: dilemma.credit,
  };
}

// After a failed vote the cards unlock again, so the next step is to pick again.
// A 4xx message from the server already says what to do, for example to wait a minute.
export function getVoteErrorMessage(error) {
  if (!error.status) {
    return "Couldn't reach the server. Check your connection, then pick a track again.";
  }
  if (error.status < 500) {
    return error.message;
  }
  return "Your vote was not saved. Pick a track to try again.";
}
