import fs from "node:fs";
import path from "node:path";
import { Sequelize } from "sequelize";
import config from "../config.js";

const serverFolder = path.resolve(import.meta.dirname, "..", "..");

function getStoragePath() {
  if (config.databaseFile === ":memory:") {
    return ":memory:";
  }

  const storagePath = path.resolve(serverFolder, config.databaseFile);
  // SQLite creates the database file, but not the folder it goes in.
  fs.mkdirSync(path.dirname(storagePath), { recursive: true });
  return storagePath;
}

const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: getStoragePath(),
  logging: false,
});

// Saves a vote about ten times faster. server.js calls this once at the start.
// WAL: SQLite writes each change at the end of a second file (game.db-wal) and moves the changes into
// the database now and then. NORMAL: it waits for the disk only at that move, not at each vote. A power
// cut can lose the votes of the last moments, but it can not break the database, and a server that
// stops loses nothing. A database in memory has no file, so both change nothing there.
export async function setFastWrites() {
  await sequelize.query("PRAGMA journal_mode = WAL");
  await sequelize.query("PRAGMA synchronous = NORMAL");
}

export default sequelize;
