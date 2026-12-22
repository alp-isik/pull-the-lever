// What only the admin can do, and who counts as the admin. The logout has a file of its own.
import { beforeEach, describe, expect, test } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { getSigningKey } from "../src/middleware/admin.js";
import { Vote } from "../src/models/index.js";
import { loginAsAdmin, newPlayer, sendVote, startNewGame } from "./helpers.js";

let firstDilemma;
let secondDilemma;

beforeEach(async () => {
  ({ firstDilemma, secondDilemma } = await startNewGame());
});

// A valid body for POST /api/admin/dilemmas.
const newDilemma = {
  text: "A trolley is heading toward three people. Pull the lever and it hits two.",
  doNothing: { trackLabel: " 3 people ", peopleOnTrack: 3 },
  pullTheLever: { trackLabel: "2 people", peopleOnTrack: 2 },
};

// An admin cookie with a token signed like the server's own tokens.
function adminCookie(payload, options) {
  const token = jwt.sign(payload, getSigningKey(), options);
  return `adminToken=${token}`;
}

describe("admin", () => {
  test("blocks the admin endpoints without login", async () => {
    await request(app).get("/api/admin/suggestions").expect(401);
    await request(app).post("/api/admin/dilemmas").send(newDilemma).expect(401);
    await request(app).put(`/api/admin/dilemmas/${firstDilemma.id}`).send(newDilemma).expect(401);
    await request(app).delete(`/api/admin/dilemmas/${firstDilemma.id}`).expect(401);
  });

  test("rejects a wrong password", async () => {
    await request(app).post("/api/admin/login").send({ password: "wrong" }).expect(401);
  });

  test("rejects a forged admin cookie", async () => {
    await request(app)
      .get("/api/admin/suggestions")
      .set("Cookie", "adminToken=not-a-real-token")
      .expect(401);
  });

  test("accepts a valid admin token, but not an expired one or one with another role", async () => {
    const validToken = adminCookie({ role: "admin", loginAt: Date.now() }, { expiresIn: "1h" });
    await request(app).get("/api/admin/suggestions").set("Cookie", validToken).expect(200);

    const oneMinuteAgo = Math.floor(Date.now() / 1000) - 60;
    const expiredToken = adminCookie({ role: "admin", loginAt: Date.now(), exp: oneMinuteAgo });
    await request(app).get("/api/admin/suggestions").set("Cookie", expiredToken).expect(401);

    const playerToken = adminCookie({ role: "player" }, { expiresIn: "1h" });
    await request(app).get("/api/admin/suggestions").set("Cookie", playerToken).expect(401);
    const session = await request(app).get("/api/admin/session").set("Cookie", playerToken);
    expect(session.body).toEqual({ isAdmin: false });
  });

  test("adding a dilemma puts it in the game with the two fixed answers", async () => {
    const admin = await loginAsAdmin(app);
    await admin.post("/api/admin/dilemmas").send(newDilemma).expect(201);

    const list = await newPlayer(app).get("/api/dilemmas");
    expect(list.body).toHaveLength(3);
    expect(list.body[2].options).toMatchObject([
      { text: "Leave it", position: 0, trackLabel: "3 people", peopleOnTrack: 3 },
      { text: "Pull it", position: 1, trackLabel: "2 people", peopleOnTrack: 2 },
    ]);
  });

  test("rejects a dilemma without text or with text over 200 characters", async () => {
    const admin = await loginAsAdmin(app);
    await admin
      .post("/api/admin/dilemmas")
      .send({ ...newDilemma, text: undefined })
      .expect(400);
    await admin
      .post("/api/admin/dilemmas")
      .send({ ...newDilemma, text: "x".repeat(201) })
      .expect(400);
  });

  test("rejects a track that is not an object", async () => {
    const admin = await loginAsAdmin(app);
    await admin
      .post("/api/admin/dilemmas")
      .send({ ...newDilemma, doNothing: "5 people" })
      .expect(400);
  });

  test("rejects a number of people sent as a string", async () => {
    const admin = await loginAsAdmin(app);
    await admin
      .post("/api/admin/dilemmas")
      .send({ ...newDilemma, pullTheLever: { trackLabel: "3 people", peopleOnTrack: "3" } })
      .expect(400);
  });

  test("rejects a track without people", async () => {
    const admin = await loginAsAdmin(app);
    await admin
      .post("/api/admin/dilemmas")
      .send({ ...newDilemma, doNothing: { trackLabel: "Nobody", peopleOnTrack: 0 } })
      .expect(400);
  });

  test("rejects more than 5 people on a track", async () => {
    const admin = await loginAsAdmin(app);
    await admin
      .post("/api/admin/dilemmas")
      .send({ ...newDilemma, pullTheLever: { trackLabel: "6 people", peopleOnTrack: 6 } })
      .expect(400);
  });

  test("rejects a track label that is too long", async () => {
    const admin = await loginAsAdmin(app);
    await admin
      .post("/api/admin/dilemmas")
      .send({ ...newDilemma, doNothing: { trackLabel: "x".repeat(31), peopleOnTrack: 1 } })
      .expect(400);
  });

  test("editing a dilemma changes its text and tracks in place and keeps its votes", async () => {
    const [doNothing, pullTheLever] = firstDilemma.Options;
    const player = newPlayer(app);
    await sendVote(player, firstDilemma, doNothing);

    const admin = await loginAsAdmin(app);
    const edited = await admin
      .put(`/api/admin/dilemmas/${firstDilemma.id}`)
      .send(newDilemma)
      .expect(200);

    expect(edited.body).toEqual({
      id: firstDilemma.id,
      key: null,
      text: newDilemma.text,
      credit: null,
      options: [
        {
          id: doNothing.id,
          text: "Leave it",
          position: 0,
          trackLabel: "3 people",
          peopleOnTrack: 3,
          outcome: null,
        },
        {
          id: pullTheLever.id,
          text: "Pull it",
          position: 1,
          trackLabel: "2 people",
          peopleOnTrack: 2,
          outcome: null,
        },
      ],
    });
    // The player still has the pick, and the list has the new dilemma.
    const list = await player.get("/api/dilemmas");
    expect(list.body[0]).toEqual({ ...edited.body, pickedOptionId: doNothing.id });
    expect(list.body[1].text).toBe("Two or one?");
  });

  test("editing a dilemma with the same text works", async () => {
    const admin = await loginAsAdmin(app);
    const [doNothing, pullTheLever] = firstDilemma.Options;
    const unchanged = {
      text: firstDilemma.text,
      doNothing: { trackLabel: doNothing.trackLabel, peopleOnTrack: doNothing.peopleOnTrack },
      pullTheLever: {
        trackLabel: pullTheLever.trackLabel,
        peopleOnTrack: pullTheLever.peopleOnTrack,
      },
    };
    await admin.put(`/api/admin/dilemmas/${firstDilemma.id}`).send(unchanged).expect(200);
  });

  test("editing checks the dilemma like adding, and the ID", async () => {
    const admin = await loginAsAdmin(app);
    await admin
      .put(`/api/admin/dilemmas/${firstDilemma.id}`)
      .send({ ...newDilemma, text: " " })
      .expect(400);
    await admin
      .put(`/api/admin/dilemmas/${firstDilemma.id}`)
      .send({ ...newDilemma, pullTheLever: { trackLabel: "6 people", peopleOnTrack: 6 } })
      .expect(400);
    await admin.put("/api/admin/dilemmas/abc").send(newDilemma).expect(400);
    await admin.put("/api/admin/dilemmas/9999").send(newDilemma).expect(404);

    const list = await newPlayer(app).get("/api/dilemmas");
    expect(list.body[0].text).toBe("Five or one?");
  });

  test("deleting a dilemma removes it and its votes", async () => {
    const [doNothing] = firstDilemma.Options;
    await newPlayer(app)
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: doNothing.id });

    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/dilemmas/${firstDilemma.id}`).expect(204);

    const list = await newPlayer(app).get("/api/dilemmas");
    expect(list.body.map((dilemma) => dilemma.id)).toEqual([secondDilemma.id]);
    expect(await Vote.count()).toBe(0);
  });

  test("deleting a suggestion removes it from the list", async () => {
    const sent = await newPlayer(app).post("/api/suggestions").send({ text: "An idea" });

    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/suggestions/${sent.body.id}`).expect(204);

    const suggestions = await admin.get("/api/admin/suggestions");
    expect(suggestions.body).toEqual([]);
  });

  test("returns 404 when the thing to delete does not exist", async () => {
    const admin = await loginAsAdmin(app);
    await admin.delete("/api/admin/dilemmas/9999").expect(404);
    await admin.delete("/api/admin/suggestions/9999").expect(404);
  });

  test("the session shows if the browser is logged in as admin", async () => {
    const guest = await request(app).get("/api/admin/session").expect(200);
    expect(guest.body).toEqual({ isAdmin: false });

    const admin = await loginAsAdmin(app);
    const session = await admin.get("/api/admin/session").expect(200);
    expect(session.body).toEqual({ isAdmin: true });
  });

  test("logout ends the admin session", async () => {
    const admin = await loginAsAdmin(app);
    await admin.post("/api/admin/logout").send({}).expect(200);

    const session = await admin.get("/api/admin/session");
    expect(session.body).toEqual({ isAdmin: false });
    await admin.get("/api/admin/suggestions").expect(401);
  });
});
