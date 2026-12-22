// A player who runs a question back and picks again: the new vote takes the place of the old one.
import { beforeEach, describe, expect, test } from "vitest";
import app from "../src/app.js";
import { Vote } from "../src/models/index.js";
import { changeVote, loginAsAdmin, newPlayer, sendVote, startNewGame } from "./helpers.js";

let firstDilemma;
let secondDilemma;
let doNothing;
let pullTheLever;

beforeEach(async () => {
  ({ firstDilemma, secondDilemma } = await startNewGame());
  [doNothing, pullTheLever] = firstDilemma.Options;
});

async function getPicks(player) {
  const { body } = await player.get("/api/dilemmas").expect(200);
  return body.map(({ pickedOptionId }) => pickedOptionId);
}

describe("PUT /api/dilemmas/:id/votes", () => {
  test("puts the new vote in the place of the old one, so the player counts once", async () => {
    const player = newPlayer(app);
    await sendVote(player, firstDilemma, doNothing).expect(200);

    const { body } = await changeVote(player, firstDilemma, pullTheLever).expect(200);

    expect(body.pickedOptionId).toBe(pullTheLever.id);
    expect(body.totalVotes).toBe(1);
    expect(body.options.map(({ votes }) => votes)).toEqual([0, 1]);
    expect(await getPicks(player)).toEqual([pullTheLever.id, null]);
    const summary = await player.get("/api/players/me/summary").expect(200);
    expect(summary.body.picks.map(({ pickedText }) => pickedText)).toEqual(["Pull it"]);
  });

  test("changes nothing when it comes twice", async () => {
    const player = newPlayer(app);
    await sendVote(player, firstDilemma, doNothing).expect(200);
    const first = await changeVote(player, firstDilemma, pullTheLever).expect(200);
    const second = await changeVote(player, firstDilemma, pullTheLever).expect(200);

    expect(second.body).toEqual(first.body);
  });

  test("leaves the votes of other players and on other dilemmas alone", async () => {
    const player = newPlayer(app);
    const other = newPlayer(app);
    await sendVote(other, firstDilemma, doNothing).expect(200);
    await sendVote(player, firstDilemma, doNothing).expect(200);
    await sendVote(player, secondDilemma, secondDilemma.Options[0]).expect(200);

    const { body } = await changeVote(player, firstDilemma, pullTheLever).expect(200);

    expect(body.options.map(({ votes }) => votes)).toEqual([1, 1]);
    expect(await getPicks(other)).toEqual([doNothing.id, null]);
    expect(await getPicks(player)).toEqual([pullTheLever.id, secondDilemma.Options[0].id]);
  });

  test("is the answer that a normal vote after it returns", async () => {
    const player = newPlayer(app);
    await sendVote(player, firstDilemma, doNothing).expect(200);
    await changeVote(player, firstDilemma, pullTheLever).expect(200);

    const { body } = await sendVote(player, firstDilemma, doNothing).expect(200);

    expect(body.pickedOptionId).toBe(pullTheLever.id);
  });

  // The answers can go in another tab, between the rewind and the new pick.
  test("saves a first vote when there is none to change", async () => {
    const player = newPlayer(app);
    await sendVote(player, secondDilemma, secondDilemma.Options[0]).expect(200);

    const { body } = await changeVote(player, firstDilemma, pullTheLever).expect(200);

    expect(body.pickedOptionId).toBe(pullTheLever.id);
    expect(body.totalVotes).toBe(1);
  });

  test("keeps the old vote when the new one is not valid", async () => {
    const player = newPlayer(app);
    await sendVote(player, firstDilemma, doNothing).expect(200);

    await changeVote(player, firstDilemma, secondDilemma.Options[0]).expect(400);
    await changeVote(player, firstDilemma, { id: "1e0" }).expect(400);

    expect(await getPicks(player)).toEqual([doNothing.id, null]);
  });

  test("gets 404 on a dilemma that the admin deleted", async () => {
    const player = newPlayer(app);
    await sendVote(player, firstDilemma, doNothing).expect(200);
    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/dilemmas/${firstDilemma.id}`).expect(204);

    await changeVote(player, firstDilemma, pullTheLever).expect(404);

    expect(await Vote.count()).toBe(0);
  });
});
