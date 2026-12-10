// Fill the database with fake votes, so the results look like a game with many players.
// For local work and screenshots only. Each run replaces the fake votes of the run before.
// Run: npm run seed:votes        Remove them: npm run seed:votes -- --remove
import { randomUUID } from "node:crypto";
import { Op } from "sequelize";
import config from "../config.js";
import { Dilemma, Option, sequelize, Vote } from "../models/index.js";

// Fake players get IDs that start with this, so the script can find and remove their votes.
const FAKE_PLAYER_PREFIX = "fake-";
const MIN_VOTES = 20;
const MAX_VOTES = 400;

function randomWholeNumber(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

// A fake player ID with the same length as a real one (36 characters).
function newFakePlayerId() {
  return FAKE_PLAYER_PREFIX + randomUUID().slice(FAKE_PLAYER_PREFIX.length);
}

// Votes for one dilemma: a random number of votes, split at a random share between the two
// options, so some dilemmas get a clear winner and some a close call.
function makeFakeVotes(dilemma) {
  const [first, second] = dilemma.Options;
  const total = randomWholeNumber(MIN_VOTES, MAX_VOTES);
  const firstCount = Math.round(total * Math.random());
  const votes = [];
  for (let index = 0; index < total; index += 1) {
    const option = index < firstCount ? first : second;
    votes.push({ playerId: newFakePlayerId(), dilemmaId: dilemma.id, optionId: option.id });
  }
  return votes;
}

if (config.isProduction) {
  console.log("Fake votes are for local work only. Nothing was changed.");
  process.exit(1);
}

await sequelize.sync();

const removedCount = await Vote.destroy({
  where: { playerId: { [Op.startsWith]: FAKE_PLAYER_PREFIX } },
});
console.log(`Removed ${removedCount} fake votes.`);

if (!process.argv.includes("--remove")) {
  const dilemmas = await Dilemma.findAll({ include: Option });
  const votes = dilemmas.flatMap(makeFakeVotes);
  await Vote.bulkCreate(votes);
  console.log(`Added ${votes.length} fake votes to ${dilemmas.length} dilemmas.`);
}

await sequelize.close();
