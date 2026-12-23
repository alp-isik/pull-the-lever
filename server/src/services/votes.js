import { ForeignKeyConstraintError, UniqueConstraintError } from "sequelize";
import { httpError } from "../errors.js";
import { Dilemma, Option, sequelize, Vote } from "../models/index.js";

// Below this many votes, the percentages say too little about other players.
const MIN_VOTES_FOR_RESULT = 5;
// At or above this share of agreement, a pick is mainstream.
const MAINSTREAM_PERCENT = 60;
// At or below this share of agreement, a pick is a hot take.
const HOT_TAKE_PERCENT = 40;

// A whole percent. A small share of many votes rounds to 0, and a large one to 100, so the results
// carry the number of votes too: the client then writes "less than 1%" or "more than 99%"
// (client/src/components/play/percent.js).
// The bigger of the two shares is what the smaller one leaves of 100. If both were rounded, 0.5% and
// 99.5% would add up to 101%.
function toPercent(part, total) {
  if (total === 0) {
    return 0;
  }
  if (part > total / 2) {
    return 100 - toPercent(total - part, total);
  }
  return Math.round((part / total) * 100);
}

// Sort a pick by how many players agreed with it.
export function classifyPick(agreePercent, totalVotes) {
  if (totalVotes < MIN_VOTES_FOR_RESULT) {
    return "notEnoughData";
  }
  if (agreePercent >= MAINSTREAM_PERCENT) {
    return "mainstream";
  }
  if (agreePercent <= HOT_TAKE_PERCENT) {
    return "hotTake";
  }
  return "closeCall";
}

// Return a Map of option ID -> number of votes, for every option of these dilemmas.
async function countVotesByOption(dilemmaIds) {
  const rows = await Vote.findAll({
    attributes: ["optionId", [sequelize.fn("COUNT", sequelize.col("id")), "votes"]],
    where: { dilemmaId: dilemmaIds },
    group: ["optionId"],
    raw: true,
  });
  return new Map(rows.map((row) => [row.optionId, Number(row.votes)]));
}

// The votes of all these options added up.
function sumVotes(options, votesByOption) {
  let totalVotes = 0;
  for (const option of options) {
    totalVotes += votesByOption.get(option.id) || 0;
  }
  return totalVotes;
}

async function getDilemmaResults(dilemmaId) {
  const options = await Option.findAll({
    where: { dilemmaId },
    order: [["position", "ASC"]],
  });
  const votesByOption = await countVotesByOption([dilemmaId]);
  const totalVotes = sumVotes(options, votesByOption);

  return {
    totalVotes,
    options: options.map((option) => {
      const votes = votesByOption.get(option.id) || 0;
      return { id: option.id, votes, percent: toPercent(votes, totalVotes) };
    }),
  };
}

// Save the vote and return it. If the player voted on this dilemma before, keep and return
// the first vote. Only changeVote below replaces it.
// The database has a unique key on player and dilemma, so a second vote fails to save.
// This is safe when votes arrive at the same moment. Do not use findOrCreate here: on SQLite
// it opens a transaction on a new connection, and parallel votes then lock each other.
// Return null if the admin deleted the dilemma during the vote.
async function saveFirstVote(playerId, dilemmaId, optionId) {
  try {
    return await Vote.create({ playerId, dilemmaId, optionId });
  } catch (error) {
    if (error instanceof ForeignKeyConstraintError) {
      return null;
    }
    if (!(error instanceof UniqueConstraintError)) {
      throw error;
    }
    return Vote.findOne({ where: { playerId, dilemmaId } });
  }
}

// Save the vote in the place of the player's old one, and return it. It is one statement (INSERT ... ON
// CONFLICT DO UPDATE), so it needs no transaction, and the player has one vote at every moment. Without
// an old vote, it is the first one.
// Return null if the admin deleted the dilemma during the vote.
async function replaceVote(playerId, dilemmaId, optionId) {
  try {
    const [vote] = await Vote.upsert({ playerId, dilemmaId, optionId });
    return vote;
  } catch (error) {
    if (error instanceof ForeignKeyConstraintError) {
      return null;
    }
    throw error;
  }
}

// The client moves the player on to the next dilemma when the admin removed this one.
function dilemmaGoneError() {
  return httpError(404, "This dilemma is no longer in the game.");
}

// Save the player's vote with save (saveFirstVote or replaceVote), and return how everyone voted on this
// dilemma.
// Throw 400 if the option belongs to another dilemma, and 404 if the admin deleted the
// dilemma before or during the vote. The delete can come between any two steps below.
async function saveAndCount(save, playerId, dilemmaId, optionId) {
  const option = await Option.findOne({ where: { id: optionId, dilemmaId } });
  if (!option) {
    // Its options go with a deleted dilemma, so check which case this is.
    if (!(await Dilemma.findByPk(dilemmaId))) {
      throw dilemmaGoneError();
    }
    throw httpError(400, "This option is not part of this dilemma.");
  }

  const vote = await save(playerId, dilemmaId, optionId);
  if (!vote) {
    throw dilemmaGoneError();
  }
  const results = await getDilemmaResults(dilemmaId);
  const pickedResult = results.options.find((result) => result.id === vote.optionId);
  if (!pickedResult) {
    throw dilemmaGoneError();
  }

  return {
    pickedOptionId: vote.optionId,
    category: classifyPick(pickedResult.percent, results.totalVotes),
    ...results,
  };
}

// The first vote of the player on this dilemma counts, also when more come after it.
export function castVote(playerId, dilemmaId, optionId) {
  return saveAndCount(saveFirstVote, playerId, dilemmaId, optionId);
}

// The last vote counts: the player took the old one back.
export function changeVote(playerId, dilemmaId, optionId) {
  return saveAndCount(replaceVote, playerId, dilemmaId, optionId);
}

// Return a Map of dilemma ID -> the option ID this player picked.
export async function findPicksByPlayer(playerId) {
  const votes = await Vote.findAll({ where: { playerId }, raw: true });
  return new Map(votes.map((vote) => [vote.dilemmaId, vote.optionId]));
}

export async function deleteVotesOfPlayer(playerId) {
  await Vote.destroy({ where: { playerId } });
}

export async function getPlayerSummary(playerId) {
  const playerVotes = await Vote.findAll({
    where: { playerId },
    include: [{ model: Dilemma, include: Option }, { model: Option }],
    order: [["dilemmaId", "ASC"]],
  });

  const dilemmaIds = playerVotes.map((vote) => vote.dilemmaId);
  const votesByOption = await countVotesByOption(dilemmaIds);

  const summary = {
    answered: playerVotes.length,
    minVotesForResult: MIN_VOTES_FOR_RESULT,
    mainstreamPercent: MAINSTREAM_PERCENT,
    hotTakePercent: HOT_TAKE_PERCENT,
    counts: { mainstream: 0, closeCall: 0, hotTake: 0, notEnoughData: 0 },
    picks: [],
  };

  for (const vote of playerVotes) {
    const totalVotes = sumVotes(vote.Dilemma.Options, votesByOption);
    const agreeVotes = votesByOption.get(vote.optionId) || 0;
    const agreePercent = toPercent(agreeVotes, totalVotes);
    const category = classifyPick(agreePercent, totalVotes);

    summary.counts[category] += 1;
    summary.picks.push({
      dilemmaId: vote.dilemmaId,
      key: vote.Dilemma.key,
      dilemmaText: vote.Dilemma.text,
      pickedText: vote.Option.text,
      pickedPosition: vote.Option.position,
      // Who or what was on the picked track: the tram hit them.
      trackLabel: vote.Option.trackLabel,
      peopleOnTrack: vote.Option.peopleOnTrack,
      agreePercent,
      agreeVotes,
      totalVotes,
      category,
    });
  }

  return summary;
}
