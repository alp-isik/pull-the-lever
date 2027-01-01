// What the server adds at its start (server.js): the starter dilemmas that the database does not know yet.
import { beforeEach, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import starterDilemmas from "../src/db/dilemmas.json" with { type: "json" };
import { Dilemma, sequelize, Vote } from "../src/models/index.js";
import { addNewStarterDilemmas } from "../src/services/dilemmas.js";
import { voteLimit } from "../src/middleware/rateLimits.js";
import { loginAsAdmin, newDilemma, newPlayer, sendVote, TEST_IP } from "./helpers.js";

const STARTER_KEYS = starterDilemmas.map(({ key }) => key);

let admin;

beforeEach(async () => {
  await sequelize.sync({ force: true });
  await voteLimit.resetKey(TEST_IP);
  admin = await loginAsAdmin(app);
});

async function getGame(player = request(app)) {
  const response = await player.get("/api/dilemmas").expect(200);
  return response.body;
}

async function getKeys() {
  return (await getGame()).map(({ key }) => key);
}

// A database from before these starter dilemmas were in the file.
async function startWithout(...keys) {
  await addNewStarterDilemmas();
  await Dilemma.destroy({ where: { key: keys } });
}

describe("a start of the server", () => {
  test("fills an empty database in the order of the file", async () => {
    expect(await addNewStarterDilemmas()).toBe(starterDilemmas.length);
    expect(await getKeys()).toEqual(STARTER_KEYS);
  });

  test("adds nothing the second time", async () => {
    await addNewStarterDilemmas();
    expect(await addNewStarterDilemmas()).toBe(0);
    expect(await getKeys()).toEqual(STARTER_KEYS);
  });

  test("puts a new starter dilemma in its place, and the ones of the admin stay last", async () => {
    await startWithout(STARTER_KEYS[0], STARTER_KEYS[5]);
    const first = await admin.post("/api/admin/dilemmas").send(newDilemma).expect(201);
    const second = await admin.post("/api/admin/dilemmas").send(newDilemma).expect(201);

    expect(await addNewStarterDilemmas()).toBe(2);

    const game = await getGame();
    expect(game.map(({ key }) => key)).toEqual([...STARTER_KEYS, null, null]);
    expect(game.slice(-2).map(({ id }) => id)).toEqual([first.body.id, second.body.id]);
  });

  test("keeps every vote, and the summary has the order of the game", async () => {
    await startWithout(STARTER_KEYS[0]);
    const player = newPlayer(app);
    const [dilemma] = await getGame();
    await sendVote(player, dilemma, dilemma.options[1]).expect(200);

    await addNewStarterDilemmas();

    const [added, voted] = await getGame(player);
    expect(added.pickedOptionId).toBeNull();
    expect(voted).toMatchObject({ id: dilemma.id, pickedOptionId: dilemma.options[1].id });
    await sendVote(player, added, added.options[0]).expect(200);
    const summary = await player.get("/api/players/me/summary").expect(200);
    expect(summary.body.picks.map(({ key }) => key)).toEqual(STARTER_KEYS.slice(0, 2));
  });
});

describe("a starter dilemma that the admin deleted", () => {
  test("does not come back at the next start, and its votes are gone", async () => {
    await addNewStarterDilemmas();
    const [dilemma, other] = await getGame();
    const player = newPlayer(app);
    await sendVote(player, dilemma, dilemma.options[0]).expect(200);
    await sendVote(player, other, other.options[0]).expect(200);

    await admin.delete(`/api/admin/dilemmas/${dilemma.id}`).expect(204);

    expect(await addNewStarterDilemmas()).toBe(0);
    expect(await getKeys()).toEqual(STARTER_KEYS.slice(1));
    expect(await Vote.count()).toBe(1);
    const summary = await player.get("/api/players/me/summary").expect(200);
    expect(summary.body.answered).toBe(1);
  });

  test("is gone for every request", async () => {
    await addNewStarterDilemmas();
    const [dilemma] = await getGame();
    await admin.delete(`/api/admin/dilemmas/${dilemma.id}`).expect(204);

    await admin.delete(`/api/admin/dilemmas/${dilemma.id}`).expect(404);
    await admin.put(`/api/admin/dilemmas/${dilemma.id}`).send(newDilemma).expect(404);
    await sendVote(request(app), dilemma, dilemma.options[0]).expect(404);
  });
});

test("a starter dilemma that the admin made into another question does not come back", async () => {
  await addNewStarterDilemmas();
  const [dilemma] = await getGame();
  const edits = [1, 2].map(() =>
    admin.put(`/api/admin/dilemmas/${dilemma.id}`).send(newDilemma).expect(200),
  );
  await Promise.all(edits);

  expect(await addNewStarterDilemmas()).toBe(0);
  const game = await getGame();
  expect(game.map(({ key }) => key)).toEqual([...STARTER_KEYS.slice(1), null]);
  expect(game.at(-1).id).toBe(dilemma.id);
});
