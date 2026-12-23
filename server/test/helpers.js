// Helpers that several test files share. Each test file passes in its own app, so its rate
// limits and its logout time stay its own.
import request from "supertest";
import { adminLoginLimit, suggestionLimit, voteLimit } from "../src/middleware/rateLimits.js";
import { sequelize } from "../src/models/index.js";
import { createDilemma } from "../src/services/dilemmas.js";

// Every request of a test comes from this address, the key of the rate limits.
export const TEST_IP = "127.0.0.1";

// A valid body for POST /api/admin/dilemmas.
export const newDilemma = {
  text: "A trolley is heading toward three people. Pull the lever and it hits two.",
  doNothing: { trackLabel: " 3 people ", peopleOnTrack: 3 },
  pullTheLever: { trackLabel: "2 people", peopleOnTrack: 2 },
};

// Empty tables, no requests counted toward the rate limits, and two dilemmas in the game.
export async function startNewGame() {
  await sequelize.sync({ force: true });
  for (const limit of [adminLoginLimit, suggestionLimit, voteLimit]) {
    await limit.resetKey(TEST_IP);
  }
  const firstDilemma = await createFiveOrOneDilemma();
  const secondDilemma = await createDilemma(
    "Two or one?",
    { trackLabel: "2 people", peopleOnTrack: 2 },
    { trackLabel: "1 person", peopleOnTrack: 1 },
  );
  return { firstDilemma, secondDilemma };
}

export function createFiveOrOneDilemma() {
  return createDilemma(
    "Five or one?",
    { trackLabel: "5 people", peopleOnTrack: 5 },
    { trackLabel: "1 person", peopleOnTrack: 1 },
  );
}

// A supertest agent keeps cookies between requests, like one browser.
// Each test may send up to 60 votes, the vote limit. The limits are tested in rate-limits.test.js.
export function newPlayer(app) {
  return request.agent(app);
}

export function sendVote(player, dilemma, option) {
  return player.post(`/api/dilemmas/${dilemma.id}/votes`).send({ optionId: option.id });
}

export function changeVote(player, dilemma, option) {
  return player.put(`/api/dilemmas/${dilemma.id}/votes`).send({ optionId: option.id });
}

export async function loginAsAdmin(app) {
  const admin = request.agent(app);
  await admin.post("/api/admin/login").send({ password: process.env.ADMIN_PASSWORD }).expect(200);
  return admin;
}
