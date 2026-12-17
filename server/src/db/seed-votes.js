// Fill the database with fake demo votes, so the results look like a game with many players.
// Each dilemma's split lies near a target share in fake-vote-targets.json: a published survey
// where one exists, else an estimate. For local work and screenshots only.
// Each run replaces the fake votes of the run before.
// Run: npm run seed:votes        Remove them: npm run seed:votes -- --remove
import { randomUUID } from "node:crypto";
import { Op } from "sequelize";
import config from "../config.js";
import { sequelize, Vote } from "../models/index.js";
import { findAllDilemmas } from "../services/dilemmas.js";
import { pickFakeVoteCounts } from "./fake-vote-counts.js";
import voteTargets from "./fake-vote-targets.json" with { type: "json" };

// Fake players get IDs that start with this, so the script can find and remove their votes.
const FAKE_PLAYER_PREFIX = "fake-";
// A dilemma without a target, such as one added on the admin page, gets an even split.
const FALLBACK_PULL_PERCENT = 50;

const pullPercentByText = new Map(
  voteTargets.map((target) => [target.text, target.pullTheLeverPercent]),
);

// A fake player ID with the same length as a real one (36 characters).
function newFakePlayerId() {
  return FAKE_PLAYER_PREFIX + randomUUID().slice(FAKE_PLAYER_PREFIX.length);
}

function makeVotes(dilemma, option, count) {
  return Array.from({ length: count }, () => ({
    playerId: newFakePlayerId(),
    dilemmaId: dilemma.id,
    optionId: option.id,
  }));
}

// Votes for one dilemma. Its options come top track first: "Do nothing", then "Pull the lever".
function makeFakeVotes(dilemma, index, dilemmas) {
  let pullPercent = pullPercentByText.get(dilemma.text);
  if (pullPercent === undefined) {
    console.warn(`No target share for dilemma ${dilemma.id}, so it gets about 50/50.`);
    pullPercent = FALLBACK_PULL_PERCENT;
  }

  const counts = pickFakeVoteCounts(pullPercent, index, dilemmas.length);
  const [doNothingOption, pullTheLeverOption] = dilemma.Options;
  return [
    ...makeVotes(dilemma, doNothingOption, counts.doNothing),
    ...makeVotes(dilemma, pullTheLeverOption, counts.pullTheLever),
  ];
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
  const dilemmas = await findAllDilemmas();
  const votes = dilemmas.flatMap(makeFakeVotes);
  await Vote.bulkCreate(votes);
  console.log(`Added ${votes.length} fake votes to ${dilemmas.length} dilemmas.`);
}

await sequelize.close();
