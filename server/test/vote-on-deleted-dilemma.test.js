import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import request from "supertest";
import { UniqueConstraintError } from "sequelize";
import app from "../src/app.js";
import { Option, sequelize, Vote } from "../src/models/index.js";
import { createFiveOrOneDilemma, loginAsAdmin } from "./helpers.js";

// Every request here comes from one IP address. Keep the votes in this file under the vote limit
// of 60 a minute, or the last ones get 429.
let dilemma;

beforeEach(async () => {
  await sequelize.sync({ force: true });
  dilemma = await createFiveOrOneDilemma();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function sendVote(optionId) {
  // request(app) sends no cookie, so each vote comes from a new player.
  return request(app).post(`/api/dilemmas/${dilemma.id}/votes`).send({ optionId });
}

describe("a vote on a dilemma that the admin deletes", () => {
  test("gets 404, also when the delete happens during the vote", async () => {
    const [doNothing] = dilemma.Options;
    const admin = await loginAsAdmin(app);

    const votes = Array.from({ length: 20 }, () => sendVote(doNothing.id));
    const deletion = admin.delete(`/api/admin/dilemmas/${dilemma.id}`);
    const [deleteResponse, ...voteResponses] = await Promise.all([deletion, ...votes]);

    expect(deleteResponse.status).toBe(204);
    for (const response of voteResponses) {
      expect([200, 404]).toContain(response.status);
    }
    expect(await Vote.count()).toBe(0);
  });

  // The two tests below make one step of the vote see the dilemma before the delete,
  // so each step that runs after the delete is tested every time, not only by chance.
  test("gets 404 when the delete comes after the option check", async () => {
    const [doNothing] = dilemma.Options;
    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/dilemmas/${dilemma.id}`).expect(204);
    vi.spyOn(Option, "findOne").mockResolvedValueOnce(doNothing);

    const response = await sendVote(doNothing.id);

    expect(response.status).toBe(404);
    expect(await Vote.count()).toBe(0);
  });

  test("gets 404 when the delete removes the first vote of a player who votes twice", async () => {
    const [doNothing] = dilemma.Options;
    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/dilemmas/${dilemma.id}`).expect(204);
    vi.spyOn(Option, "findOne").mockResolvedValueOnce(doNothing);
    vi.spyOn(Vote, "create").mockRejectedValueOnce(new UniqueConstraintError({}));

    const response = await sendVote(doNothing.id);

    expect(response.status).toBe(404);
  });

  test("after the delete gets 404 with a message that says why", async () => {
    const [doNothing] = dilemma.Options;
    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/dilemmas/${dilemma.id}`).expect(204);

    const response = await sendVote(doNothing.id).expect(404);

    expect(response.body.error).toBe("This dilemma is no longer in the game.");
  });
});
