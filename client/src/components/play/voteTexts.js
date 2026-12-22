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

function countVotes(totalVotes) {
  return `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`;
}

// The small line under the line that says what the answer did: "Only 12% would do the same. 340 votes." It is one
// row on a small phone, so with an earlier vote it has only that note: the share is on the card too.
function describeOthers({ category, totalVotes, isEarlierVote }, pickedResult) {
  if (isEarlierVote) {
    return EARLIER_VOTE_NOTE;
  }
  if (totalVotes <= 1) {
    return "You are the first to answer this one.";
  }
  const agreePercent =
    category === "hotTake"
      ? formatSmallPercent(pickedResult.percent, pickedResult.votes)
      : formatPercentAtStart(pickedResult.percent, pickedResult.votes, totalVotes);
  return `${agreePercent} would do the same. ${countVotes(totalVotes)}.`;
}

// The small line under the sentence that says how many agree.
function describeVotes({ totalVotes, isEarlierVote }) {
  const votes = `${countVotes(totalVotes)} so far.`;
  return isEarlierVote ? `${votes} ${EARLIER_VOTE_NOTE}` : votes;
}

// The result of a vote in words, as a big sentence and a small line below it. A starter dilemma says what the
// kept pick did, and below it how many would do the same. Any other one says how many agree, and below it the
// number of votes. Then two parts that are often null: if the answer is the same as at the start, and who
// thought of the dilemma.
export function describeResults(results, dilemma, dilemmas) {
  const { category, pickedOptionId, totalVotes } = results;
  const pickedResult = findOptionResult(results, pickedOptionId);
  const { outcome } = dilemma.options.find(({ id }) => id === pickedOptionId);
  return {
    sentence: outcome ?? describeAgreement(category, pickedResult, totalVotes),
    details: outcome ? describeOthers(results, pickedResult) : describeVotes(results),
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
