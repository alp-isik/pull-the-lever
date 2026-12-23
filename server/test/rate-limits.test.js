import { beforeAll, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { apiLimit, voteLimit } from "../src/middleware/rateLimits.js";
import { sequelize, Vote } from "../src/models/index.js";
import { changeVote, createFiveOrOneDilemma, loginAsAdmin, sendVote, TEST_IP } from "./helpers.js";

// The rate limits have their own test file. Vitest gives each file its own copy of the app, so the
// limits here start at zero and no other test uses them up. The tests of all requests are the last
// ones, because they use up the limit of this file.
// The limits come from the Security section of docs/setup.md.

// A test here sends up to 600 requests. On a busy computer that takes longer than the 5 seconds of Vitest.
const TIMEOUT_MS = 30000;

let dilemma;

beforeAll(async () => {
  await sequelize.sync({ force: true });
  dilemma = await createFiveOrOneDilemma();
});

describe("rate limits", { timeout: TIMEOUT_MS }, () => {
  test("blocks votes after 60 in a minute, even from new players", async () => {
    const [doNothing] = dilemma.Options;
    for (let vote = 0; vote < 60; vote++) {
      // request(app) sends no cookie, so each vote comes from a new player.
      await sendVote(request(app), dilemma, doNothing).expect(200);
    }

    const response = await sendVote(request(app), dilemma, doNothing).expect(429);
    expect(response.body.error).toMatch(/voting too fast/);
    // A changed vote counts for the same limit.
    await changeVote(request(app), dilemma, doNothing).expect(429);
  });

  test("blocks votes after 300 in an hour, also when they come slowly", async () => {
    const [doNothing] = dilemma.Options;
    let saved = await Vote.count();
    for (; saved < 300; saved++) {
      // As if a minute went by between the votes.
      await voteLimit.resetKey(TEST_IP);
      await sendVote(request(app), dilemma, doNothing).expect(200);
    }

    await voteLimit.resetKey(TEST_IP);
    const response = await sendVote(request(app), dilemma, doNothing).expect(429);
    expect(response.body.error).toMatch(/Too many votes/);
  });

  test("blocks password guessing, but not the admin's own browser on the same address", async () => {
    function tryPassword(client, password) {
      return client.post("/api/admin/login").send({ password });
    }
    const admin = await loginAsAdmin(app);
    await admin.post("/api/admin/logout").send({}).expect(200);

    for (let attempt = 0; attempt < 19; attempt++) {
      await tryPassword(request(app), "wrong").expect(401);
    }
    // A few mistakes of somebody else do not stop a browser that the server does not know.
    await tryPassword(request(app), process.env.ADMIN_PASSWORD).expect(200);
    await tryPassword(request(app), "wrong").expect(401);

    // Now it is guessing. The right password does not work either, or a script would find it.
    const blocked = await tryPassword(request(app), process.env.ADMIN_PASSWORD).expect(429);
    expect(blocked.body.error).toMatch(/Too many failed logins/);
    await tryPassword(admin, process.env.ADMIN_PASSWORD).expect(200);

    // The known browser has the same limit.
    for (let attempt = 0; attempt < 20; attempt++) {
      await tryPassword(admin, "wrong").expect(401);
    }
    await tryPassword(admin, process.env.ADMIN_PASSWORD).expect(429);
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

  test("blocks an address after 600 requests in a minute", async () => {
    await apiLimit.resetKey(TEST_IP);
    for (let count = 0; count < 600; count++) {
      await request(app).get("/api/admin/session").expect(200);
    }

    const response = await request(app).get("/api/admin/session").expect(429);
    expect(response.body.error).toMatch(/Too many requests/);
  });

  test("requests that the server can not read count too", async () => {
    await apiLimit.resetKey(TEST_IP);
    const sendBrokenJson = () =>
      request(app).post("/api/suggestions").type("application/json").send('{"text":');
    for (let count = 0; count < 600; count++) {
      await sendBrokenJson().expect(400);
    }

    const response = await sendBrokenJson().expect(429);
    expect(response.body.error).toMatch(/Too many requests/);
  });
});
