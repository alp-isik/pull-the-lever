import { beforeAll, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { sequelize } from "../src/models/index.js";
import { createFiveOrOneDilemma } from "./helpers.js";

// The rate limits have their own test file. Vitest gives each file its own copy of the app, so the
// limits here start at zero and no other test uses them up. Each limit is used by one test only.
// The limits come from the Security section of docs/setup.md.

let dilemma;

beforeAll(async () => {
  await sequelize.sync({ force: true });
  dilemma = await createFiveOrOneDilemma();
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

  test("blocks admin login after 5 failed attempts, even with the right password", async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await request(app).post("/api/admin/login").send({ password: "wrong" }).expect(401);
    }

    const response = await request(app)
      .post("/api/admin/login")
      .send({ password: process.env.ADMIN_PASSWORD })
      .expect(429);
    expect(response.body.error).toMatch(/Too many failed logins/);
  });

  test("blocks a player after 10 suggestions in an hour", async () => {
    const suggestion = { text: "A trolley is heading toward my homework." };
    for (let attempt = 0; attempt < 10; attempt++) {
      await request(app).post("/api/suggestions").send(suggestion).expect(201);
    }

    const response = await request(app).post("/api/suggestions").send(suggestion).expect(429);
    expect(response.body.error).toMatch(/a lot of ideas/);
  });

  test("blocks a player after 10 reports in an hour", async () => {
    const report = { text: "The tram stopped." };
    for (let attempt = 0; attempt < 10; attempt++) {
      await request(app).post("/api/reports").send(report).expect(201);
    }

    const response = await request(app).post("/api/reports").send(report).expect(429);
    expect(response.body.error).toMatch(/a lot of reports/);
  });
});
