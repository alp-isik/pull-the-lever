// What the Play page says after a vote: the result in words, or why the vote failed.
import { formatPercentAtStart, formatSmallPercent } from "./percent.js";
import { compareWithStart } from "./verdict.js";

const EARLIER_VOTE_NOTE = "You answered this one before, so your first pick counts.";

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
  const agreePercent = formatPercentAtStart(pickedResult.percent, pickedResult.votes, totalVotes);
  if (totalVotes <= 1) {
    return "You are the first to answer this one.";
  }
  if (category === "notEnoughData") {
    return `${agreePercent} agree with you so far. Too few votes to call it yet.`;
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

// The result of a vote in words: how many agree with the kept pick, and below it the number of
// votes, with a note when the server kept an earlier vote. Then two parts that are often null: if
// the answer is the same as at the start, and who thought of the dilemma.
export function describeResults(results, dilemma, dilemmas) {
  const pickedResult = findOptionResult(results, results.pickedOptionId);
  const votes = results.totalVotes === 1 ? "vote" : "votes";
  let details = `${results.totalVotes} ${votes} so far.`;
  if (results.isEarlierVote) {
    details = `${details} ${EARLIER_VOTE_NOTE}`;
  }
  return {
    sentence: describeAgreement(results.category, pickedResult, results.totalVotes),
    details,
    comparison: compareWithStart(dilemmas, dilemma.id),
    credit: dilemma.credit,
  };
}

// After a failed vote the cards unlock again, so the next step is to pick again.
// A 4xx message from the server already says what to do, for example to wait a minute.
export function getVoteErrorMessage(error) {
  if (!error.status) {
    return "Could not reach the server. Check your connection, then pick a track again.";
  }
  if (error.status < 500) {
    return error.message;
  }
  return "Your vote was not saved. Pick a track to try again.";
}
