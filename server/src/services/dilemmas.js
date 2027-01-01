// "with { type: 'json' }" tells Node to load the file as JSON data, not as code.
import starterDilemmas from "../db/dilemmas.json" with { type: "json" };
import { Dilemma, Option, sequelize } from "../models/index.js";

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

// The place of each starter dilemma in the game: key -> its place in the file.
const STARTER_PLACES = new Map(starterDilemmas.map(({ key }, place) => [key, place]));

// Sorts dilemmas in play order: the starter dilemmas as in the file, then all others, the oldest first.
export function comparePlayOrder(first, second) {
  const firstPlace = STARTER_PLACES.get(first.key) ?? STARTER_PLACES.size;
  const secondPlace = STARTER_PLACES.get(second.key) ?? STARTER_PLACES.size;
  return firstPlace - secondPlace || first.id - second.id;
}

// A dilemma without its two options is not in the game: the admin took it out, or the server stopped while it
// saved it.
function isInGame(dilemma) {
  return dilemma.Options.length === ANSWERS.length;
}

// One dilemma of the game with the top track's option first, or null.
async function findDilemma(dilemmaId, transaction) {
  const dilemma = await Dilemma.findByPk(dilemmaId, {
    include: Option,
    order: [TOP_TRACK_FIRST],
    transaction,
  });
  return dilemma && isInGame(dilemma) ? dilemma : null;
}

// doNothing and pullTheLever: what stands on each track, as { trackLabel, peopleOnTrack }.
// The text and the labels must be clean already (parseText and parseTrack in validation.js).
// Only the starter dilemmas have a key and a credit, and only the seed passes a transaction: see "Votes and players"
// in docs/decisions.md.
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

// Add the starter dilemmas that the database does not know yet, and return how many. Every vote stays.
// server.js calls this before it takes requests, so nobody votes during the transaction. All or none: after a
// stop halfway, the next start tries again.
export async function addNewStarterDilemmas() {
  const savedDilemmas = await Dilemma.findAll({ attributes: ["key"] });
  const savedKeys = new Set(savedDilemmas.map(({ key }) => key));
  const newDilemmas = starterDilemmas.filter(({ key }) => !savedKeys.has(key));

  await sequelize.transaction(async (transaction) => {
    for (const { text, doNothing, pullTheLever, key, credit } of newDilemmas) {
      await createDilemma(text, doNothing, pullTheLever, { key, credit, transaction });
    }
  });
  return newDilemmas.length;
}

function isSameTrack(option, track) {
  return option.trackLabel === track.trackLabel && option.peopleOnTrack === track.peopleOnTrack;
}

// Change the text and what stands on each track. The options keep their IDs, so the votes stay.
// With something else on a track it is another question, so it loses its key and credit: they are about the old one.
// A dilemma without options then keeps the key, or the next start adds the old question again.
// No transaction here either.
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
  if (!isSameQuestion && dilemma.key) {
    // Two edits at the same moment both come here, and the second one finds the key taken.
    const { text: oldText, key } = dilemma;
    await Dilemma.bulkCreate([{ text: oldText, key }], { ignoreDuplicates: true });
  }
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

// Every dilemma of the game in play order, with the top track's option first.
export async function findAllDilemmas() {
  const dilemmas = await Dilemma.findAll({ include: Option, order: [TOP_TRACK_FIRST] });
  return dilemmas.filter(isInGame).sort(comparePlayOrder);
}

// Take a dilemma out of the game. The database deletes its options and votes too (CASCADE).
// A starter dilemma only loses its options and votes: its key stays, so the next start does not add it again.
// Return false if the dilemma is not in the game.
export async function deleteDilemma(dilemmaId) {
  const deletedCount = await Dilemma.destroy({ where: { id: dilemmaId, key: null } });
  if (deletedCount > 0) {
    return true;
  }
  const deletedOptions = await Option.destroy({ where: { dilemmaId } });
  return deletedOptions > 0;
}
