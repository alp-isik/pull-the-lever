import { beforeAll, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { sequelize } from "../src/models/index.js";
import { createDilemma } from "../src/services/dilemmas.js";

// The rate limits have their own test file. Vitest gives each file its own copy of the app, so the
// limits here start at zero and no other test uses them up. Each limit is used by one test only.
// The limits come from the Security section of the README.

let dilemma;

beforeAll(async () => {
  await sequelize.sync({ force: true });
  dilemma = await createDilemma(
    "Five or one?",
    { trackLabel: "5 people", peopleOnTrack: 5 },
    { trackLabel: "1 person", peopleOnTrack: 1 },
  );
});

describe("rate limits", () => {
  test("blocks votes after 60 in a minute, even from new players", async () => {
    const [doNothing] = dilemma.Options;
    // request(app) sends no cookie, so each vote comes from a new player.
    for (let vote = 0; vote < 60; vote++) {
      await request(app)
        .post(`/api/dilemmas/${dilemma.id}/votes`)
        .send({ optionId: doNothing.id })
        .expect(200);
    }

    const response = await request(app)
      .post(`/api/dilemmas/${dilemma.id}/votes`)
      .send({ optionId: doNothing.id })
      .expect(429);
    expect(response.body.error).toMatch(/voted very fast/);
  });
});
