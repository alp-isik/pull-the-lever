// "with { type: 'json' }" tells Node to load the file as JSON data, not as code.
import starterDilemmas from "../db/dilemmas.json" with { type: "json" };
import { Dilemma, Option, Vote } from "../models/index.js";
import { deleteRow } from "./rows.js";

// Sort a dilemma's options so the top track's option comes first.
const TOP_TRACK_FIRST = [Option, "position", "ASC"];

// Every dilemma has the same two answers. The first takes the top (straight) track.
const ANSWERS = ["Leave it", "Pull it"];

// What each answer to a starter dilemma did, in one line for the result: key -> [Leave it, Pull it]. It comes
// from the file and not from the database, so a better line needs no new database.
const OUTCOMES = new Map(
  starterDilemmas.map(({ key, doNothing, pullTheLever }) => [
    key,
    [doNothing.outcome, pullTheLever.outcome],
  ]),
);

// One dilemma with the top track's option first, or null.
async function findDilemma(dilemmaId, transaction) {
  return Dilemma.findByPk(dilemmaId, { include: Option, order: [TOP_TRACK_FIRST], transaction });
}

// doNothing and pullTheLever: what stands on each track, as { trackLabel, peopleOnTrack }.
// The text and the labels must be clean already (parseText and parseTrack in validation.js).
// Only the starter dilemmas have a key and a credit (see models/dilemma.js).
// Both options go in with one insert, so a dilemma has two options or none. When they fail, the
// dilemma goes too. Only the seed passes a transaction: the server must not use one (see
// updateDilemma).
export async function createDilemma(
  text,
  doNothing,
  pullTheLever,
  { key = null, credit = null, transaction } = {},
) {
  const { id } = await Dilemma.create({ text, key, credit }, { transaction });
  const options = [doNothing, pullTheLever].map((track, position) => ({
    dilemmaId: id,
    text: ANSWERS[position],
    trackLabel: track.trackLabel,
    peopleOnTrack: track.peopleOnTrack,
    position,
  }));
  try {
    await Option.bulkCreate(options, { transaction });
  } catch (error) {
    await Dilemma.destroy({ where: { id }, transaction });
    throw error;
  }
  return findDilemma(id, transaction);
}

function isSameTrack(option, track) {
  return option.trackLabel === track.trackLabel && option.peopleOnTrack === track.peopleOnTrack;
}

// Change the text and what stands on each track. The options keep their IDs, so the votes stay.
// With a new text, the dilemma keeps its key and credit. With something else on a track, it is
// another question: it loses both, because the end screen and the credit are about the old one.
// The text and the labels must be clean already, like in createDilemma.
// No transaction: on SQLite it opens a second connection, and a vote at the same moment then
// fails on the lock (see saveFirstVote in results.js).
// Return null if the dilemma does not exist, also when the admin deleted it during the edit.
export async function updateDilemma(dilemmaId, text, doNothing, pullTheLever) {
  const dilemma = await findDilemma(dilemmaId);
  if (!dilemma) {
    return null;
  }

  const tracks = [doNothing, pullTheLever];
  const isSameQuestion = tracks.every((track, position) =>
    isSameTrack(dilemma.Options[position], track),
  );
  await Dilemma.update(isSameQuestion ? { text } : { text, key: null, credit: null }, {
    where: { id: dilemmaId },
  });
  await Promise.all(
    tracks.map((track, position) =>
      Option.update(
        { trackLabel: track.trackLabel, peopleOnTrack: track.peopleOnTrack },
        { where: { dilemmaId, position } },
      ),
    ),
  );
  return findDilemma(dilemmaId);
}

// Put a dilemma from the database into the shape the client uses.
export function toDilemmaJson(dilemma) {
  return {
    id: dilemma.id,
    key: dilemma.key,
    text: dilemma.text,
    credit: dilemma.credit,
    options: dilemma.Options.map((option) => ({
      id: option.id,
      text: option.text,
      // The client draws the option on this track: 0 is the top track, 1 the bottom track.
      position: option.position,
      trackLabel: option.trackLabel,
      peopleOnTrack: option.peopleOnTrack,
      // null for a dilemma from the admin page. The result then only says how many agree.
      outcome: OUTCOMES.get(dilemma.key)?.[option.position] ?? null,
    })),
  };
}

// Every dilemma in play order, with the top track's option first.
// A dilemma without its two options is left out: the server stopped while it saved it, and the game
// cannot show it.
export async function findAllDilemmas() {
  const dilemmas = await Dilemma.findAll({
    include: Option,
    order: [["id", "ASC"], TOP_TRACK_FIRST],
  });
  return dilemmas.filter((dilemma) => dilemma.Options.length === ANSWERS.length);
}

// Delete a dilemma. The database deletes its options and votes too (CASCADE).
// Return false if the dilemma does not exist.
export async function deleteDilemma(dilemmaId) {
  return deleteRow(Dilemma, dilemmaId);
}

// Return a Map of dilemma ID -> the option ID this player picked.
export async function findPicksByPlayer(playerId) {
  const votes = await Vote.findAll({ where: { playerId }, raw: true });
  return new Map(votes.map((vote) => [vote.dilemmaId, vote.optionId]));
}
