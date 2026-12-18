import { Dilemma, Option, Vote } from "../models/index.js";

// Sort a dilemma's options so the top track's option comes first.
const TOP_TRACK_FIRST = [Option, "position", "ASC"];

// Every dilemma has the same two answers. The first takes the top (straight) track.
const ANSWERS = ["Leave it", "Pull it"];

// One dilemma with the top track's option first, or null.
async function findDilemma(dilemmaId) {
  return Dilemma.findByPk(dilemmaId, { include: Option, order: [TOP_TRACK_FIRST] });
}

// doNothing and pullTheLever: what stands on each track, as { trackLabel, peopleOnTrack }.
// The text and the labels must be clean already (parseText and parseTrack in validation.js).
// Only the starter dilemmas have a key and a credit (see models/dilemma.js).
export async function createDilemma(
  text,
  doNothing,
  pullTheLever,
  { key = null, credit = null } = {},
) {
  const tracks = [doNothing, pullTheLever];
  return Dilemma.create(
    {
      text,
      key,
      credit,
      Options: tracks.map((track, position) => ({
        text: ANSWERS[position],
        trackLabel: track.trackLabel,
        peopleOnTrack: track.peopleOnTrack,
        position,
      })),
    },
    { include: Option },
  );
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
    })),
  };
}

// Every dilemma in play order, with the top track's option first.
export async function findAllDilemmas() {
  return Dilemma.findAll({
    include: Option,
    order: [["id", "ASC"], TOP_TRACK_FIRST],
  });
}

// Delete a dilemma. The database deletes its options and votes too (CASCADE).
// Return false if the dilemma does not exist.
export async function deleteDilemma(dilemmaId) {
  const deletedCount = await Dilemma.destroy({ where: { id: dilemmaId } });
  if (deletedCount === 0) {
    return false;
  }
  return true;
}

// Return a Map of dilemma ID -> the option ID this player picked.
export async function findPicksByPlayer(playerId) {
  const votes = await Vote.findAll({ where: { playerId }, raw: true });
  return new Map(votes.map((vote) => [vote.dilemmaId, vote.optionId]));
}
