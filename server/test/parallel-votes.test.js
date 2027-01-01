import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import request from "supertest";

// These tests need a database file. With a database in memory, Sequelize uses one connection
// for everything, so votes at the same moment cannot lock each other, and the tests always pass.
const databaseFolder = fs.mkdtempSync(path.join(os.tmpdir(), "pull-the-lever-test-"));
process.env.DATABASE_FILE = path.join(databaseFolder, "game.db");
// The app believes the address in X-Forwarded-For, so each new player below has their own.
process.env.TRUST_PROXY = "1";

// Import the app after the settings above, because it reads them at import.
const { default: app } = await import("../src/app.js");
const { sequelize, Vote } = await import("../src/models/index.js");
const { createFiveOrOneDilemma, sendVote } = await import("./helpers.js");

// The requests of one player come from one IP address. Keep them (now 34) under the vote limit of
// 60 a minute, or the last ones get 429.
let server;
let dilemma;
let otherDilemma;

beforeAll(async () => {
  await sequelize.sync({ force: true });
  // Start the server once. Without this, supertest starts it for each request.
  server = app.listen(0);
  await once(server, "listening");
  dilemma = await createFiveOrOneDilemma();
  otherDilemma = await createFiveOrOneDilemma();
});

afterAll(async () => {
  server.close();
  await sequelize.close();
  fs.rmSync(databaseFolder, { recursive: true, force: true });
});

describe("votes at the same moment", () => {
  test("saves the vote of 100 new players", async () => {
    const [doNothing] = dilemma.Options;
    // request(server) sends no cookie, so each request is a new player.
    const players = Array.from({ length: 100 }, () => request(server));

    const responses = await Promise.all(
      players.map((player, index) =>
        sendVote(player, dilemma, doNothing).set("X-Forwarded-For", `10.0.0.${index}`),
      ),
    );

    expect(responses.map((response) => response.status)).toEqual(Array(100).fill(200));
    expect(await Vote.count({ where: { dilemmaId: dilemma.id } })).toBe(100);
  });

  test("keeps one vote when one player sends many", async () => {
    const player = request.agent(server);
    // A player who voted before, so every vote below comes with the same cookie.
    const firstVote = await sendVote(player, otherDilemma, otherDilemma.Options[0]).expect(200);
    const playerId = firstVote.headers["set-cookie"][0].split(";")[0].split("=")[1];

    const votes = Array.from({ length: 20 }, (_, index) =>
      sendVote(player, dilemma, dilemma.Options[index % 2]),
    );
    const responses = await Promise.all(votes);

    expect(responses.map((response) => response.status)).toEqual(Array(20).fill(200));
    const savedVotes = await Vote.findAll({ where: { playerId, dilemmaId: dilemma.id } });
    expect(savedVotes).toHaveLength(1);
    // Every answer names the pick that it was sent with.
    responses.forEach((response, index) => {
      expect(response.body.pickedOptionId).toBe(dilemma.Options[index % 2].id);
    });

    // And the next one still takes the place of whichever was saved last.
    for (const option of dilemma.Options) {
      await sendVote(player, dilemma, option).expect(200);
      const [vote, ...others] = await Vote.findAll({ where: { playerId, dilemmaId: dilemma.id } });
      expect(vote.optionId).toBe(option.id);
      expect(others).toEqual([]);
    }
  });

  test("keeps one vote when one player changes it many times", async () => {
    const player = request.agent(server);
    await sendVote(player, dilemma, dilemma.Options[0]).expect(200);
    const votesBefore = await Vote.count();

    const changes = Array.from({ length: 10 }, (_, index) =>
      sendVote(player, dilemma, dilemma.Options[index % 2]),
    );
    const responses = await Promise.all(changes);

    expect(responses.map((response) => response.status)).toEqual(Array(10).fill(200));
    expect(await Vote.count()).toBe(votesBefore);
  });
});
