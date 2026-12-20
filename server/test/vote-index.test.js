import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

// These tests need a database file: a database in memory has no second file for its writes.
const databaseFolder = fs.mkdtempSync(path.join(os.tmpdir(), "pull-the-lever-index-"));
process.env.DATABASE_FILE = path.join(databaseFolder, "game.db");

// Import the rest after the setting above, because the database connection reads it at import.
const { setFastWrites } = await import("../src/db/connection.js");
const { sequelize, Vote } = await import("../src/models/index.js");
const { createFiveOrOneDilemma } = await import("./helpers.js");

const COUNT_INDEX = "votes_dilemma_id_option_id";
const PLAYER_IDS = ["player-1", "player-2", "player-3"];

async function getIndexNames() {
  const indexes = await sequelize.getQueryInterface().showIndex("Votes");
  return indexes.map((index) => index.name);
}

// An old database: the tables and the votes are there, but not the index that counts the votes.
beforeAll(async () => {
  await sequelize.sync();
  await sequelize.getQueryInterface().removeIndex("Votes", COUNT_INDEX);
  const { id, Options } = await createFiveOrOneDilemma();
  await Vote.bulkCreate(
    PLAYER_IDS.map((playerId) => ({ playerId, dilemmaId: id, optionId: Options[0].id })),
  );
});

afterAll(async () => {
  await sequelize.close();
  fs.rmSync(databaseFolder, { recursive: true, force: true });
});

test("an old database gets the index at the next start and keeps its votes", async () => {
  expect(await getIndexNames()).not.toContain(COUNT_INDEX);

  // What server.js does at the start.
  await setFastWrites();
  await sequelize.sync();

  expect(await getIndexNames()).toContain(COUNT_INDEX);
  const votes = await Vote.findAll({ order: ["playerId"] });
  expect(votes.map((vote) => vote.playerId)).toEqual(PLAYER_IDS);
});

test("a vote goes into the second file of the database", async () => {
  const [[mode]] = await sequelize.query("PRAGMA journal_mode");
  expect(mode.journal_mode).toBe("wal");
  expect(fs.existsSync(`${process.env.DATABASE_FILE}-wal`)).toBe(true);
});
