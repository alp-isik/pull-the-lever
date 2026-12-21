import { beforeEach, describe, expect, test } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { Dilemma, Option, sequelize, Vote } from "../src/models/index.js";
import { createDilemma } from "../src/services/dilemmas.js";
import { classifyPick } from "../src/services/results.js";
import { getSigningKey } from "../src/middleware/admin.js";
import { adminLoginLimit, suggestionLimit, voteLimit } from "../src/middleware/rateLimits.js";
import { createFiveOrOneDilemma, loginAsAdmin } from "./helpers.js";

let firstDilemma;
let secondDilemma;

// A valid body for POST /api/admin/dilemmas.
const newDilemma = {
  text: "A trolley is heading toward three people. Pull the lever and it hits two.",
  doNothing: { trackLabel: " 3 people ", peopleOnTrack: 3 },
  pullTheLever: { trackLabel: "2 people", peopleOnTrack: 2 },
};

// Every request in this file comes from one IP address, the key of the rate limits.
const TEST_IP = "127.0.0.1";

beforeEach(async () => {
  // Start every test with empty tables, and with no requests counted toward the rate limits.
  await sequelize.sync({ force: true });
  for (const limit of [adminLoginLimit, suggestionLimit, voteLimit]) {
    await limit.resetKey(TEST_IP);
  }
  firstDilemma = await createFiveOrOneDilemma();
  secondDilemma = await createDilemma(
    "Two or one?",
    { trackLabel: "2 people", peopleOnTrack: 2 },
    { trackLabel: "1 person", peopleOnTrack: 1 },
  );
});

// A supertest agent keeps cookies between requests, like one browser.
// Each test may send up to 60 votes, the vote limit. The limits are tested in rate-limits.test.js.
function newPlayer() {
  return request.agent(app);
}

function sendVote(player, dilemma, option) {
  return player.post(`/api/dilemmas/${dilemma.id}/votes`).send({ optionId: option.id });
}

// An admin cookie with a token signed like the server's own tokens.
function adminCookie(payload, options) {
  const token = jwt.sign(payload, getSigningKey(), options);
  return `adminToken=${token}`;
}

describe("GET /api/dilemmas", () => {
  test("returns every dilemma with its tracks", async () => {
    const response = await newPlayer().get("/api/dilemmas").expect(200);

    expect(response.body).toHaveLength(2);
    expect(response.body[0].text).toBe("Five or one?");
    expect(response.body[0].pickedOptionId).toBeNull();
    expect(response.body[0].options).toMatchObject([
      { text: "Leave it", position: 0, trackLabel: "5 people", peopleOnTrack: 5 },
      { text: "Pull it", position: 1, trackLabel: "1 person", peopleOnTrack: 1 },
    ]);
  });

  test("returns the player's pick after a vote, so a reload resumes the game", async () => {
    const player = newPlayer();
    const [, pullTheLever] = firstDilemma.Options;
    await sendVote(player, firstDilemma, pullTheLever).expect(200);

    const response = await player.get("/api/dilemmas").expect(200);

    expect(response.body.map((dilemma) => dilemma.pickedOptionId)).toEqual([pullTheLever.id, null]);
  });
});

describe("a dilemma that is not whole", () => {
  test("is not saved when one of its tracks fails", async () => {
    const goodTrack = { trackLabel: "1 person", peopleOnTrack: 1 };
    await expect(
      createDilemma("Half?", goodTrack, { trackLabel: null, peopleOnTrack: 1 }),
    ).rejects.toThrow();

    expect(await Dilemma.count({ where: { text: "Half?" } })).toBe(0);
  });

  test("is not in the player's list when the database has one", async () => {
    await Dilemma.create({ text: "No options" });
    const { id } = await Dilemma.create({ text: "One option" });
    const option = { text: "Leave it", position: 0, trackLabel: "1 person", peopleOnTrack: 1 };
    await Option.create({ ...option, dilemmaId: id });

    const response = await newPlayer().get("/api/dilemmas").expect(200);

    expect(response.body.map(({ text }) => text)).toEqual(["Five or one?", "Two or one?"]);
  });
});

describe("the key and the credit of a starter dilemma", () => {
  const tracks = {
    doNothing: { trackLabel: "2 strangers", peopleOnTrack: 2 },
    pullTheLever: { trackLabel: "Your dog", peopleOnTrack: 1 },
  };
  let starterDilemma;

  beforeEach(async () => {
    starterDilemma = await createDilemma(
      "Two strangers or your dog?",
      tracks.doNothing,
      tracks.pullTheLever,
      { key: "strangers-or-dog", credit: "Based on the Moral Machine, 2018" },
    );
  });

  async function editStarterDilemma(changes) {
    const admin = await loginAsAdmin(app);
    const response = await admin
      .put(`/api/admin/dilemmas/${starterDilemma.id}`)
      .send({ text: starterDilemma.text, ...tracks, ...changes })
      .expect(200);
    return response.body;
  }

  test("are in the dilemma list, and null for a dilemma without them", async () => {
    const list = await newPlayer().get("/api/dilemmas").expect(200);
    expect(list.body.map(({ key, credit }) => ({ key, credit }))).toEqual([
      { key: null, credit: null },
      { key: null, credit: null },
      { key: "strangers-or-dog", credit: "Based on the Moral Machine, 2018" },
    ]);
  });

  test("the admin form can not set them", async () => {
    const admin = await loginAsAdmin(app);
    const added = await admin
      .post("/api/admin/dilemmas")
      .send({ ...newDilemma, key: "classic", credit: "Me" })
      .expect(201);
    expect(added.body).toMatchObject({ key: null, credit: null });
  });

  test("stay when the admin changes only the text", async () => {
    const edited = await editStarterDilemma({ text: "Your dog, or two strangers?" });
    expect(edited).toMatchObject({
      text: "Your dog, or two strangers?",
      key: "strangers-or-dog",
      credit: "Based on the Moral Machine, 2018",
    });
  });

  test("go when the admin puts something else on a track", async () => {
    const otherAnimal = { trackLabel: "Your cat", peopleOnTrack: 1 };
    const edited = await editStarterDilemma({ pullTheLever: otherAnimal });
    expect(edited).toMatchObject({ key: null, credit: null });
    expect(edited.options[1]).toMatchObject(otherAnimal);
  });

  test("go when the admin changes the number of people", async () => {
    const edited = await editStarterDilemma({
      doNothing: { trackLabel: "2 strangers", peopleOnTrack: 3 },
    });
    expect(edited).toMatchObject({ key: null, credit: null });
  });
});

describe("POST /api/dilemmas/:id/votes", () => {
  test("saves the vote and returns the results", async () => {
    const [doNothing] = firstDilemma.Options;
    const response = await newPlayer()
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: doNothing.id })
      .expect(200);

    expect(response.body.pickedOptionId).toBe(doNothing.id);
    expect(response.body.totalVotes).toBe(1);
    expect(response.body.options[0]).toEqual({ id: doNothing.id, votes: 1, percent: 100 });
    // One vote is not enough to sort the pick.
    expect(response.body.category).toBe("notEnoughData");
  });

  test("keeps the first vote when the player votes again", async () => {
    const player = newPlayer();
    const [doNothing, pullTheLever] = firstDilemma.Options;
    await player.post(`/api/dilemmas/${firstDilemma.id}/votes`).send({ optionId: doNothing.id });

    const response = await player
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: pullTheLever.id })
      .expect(200);

    expect(response.body.pickedOptionId).toBe(doNothing.id);
    expect(response.body.totalVotes).toBe(1);
  });

  test("counts votes from different players", async () => {
    const [doNothing, pullTheLever] = firstDilemma.Options;
    await newPlayer()
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: doNothing.id });
    const response = await newPlayer()
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: pullTheLever.id });

    expect(response.body.totalVotes).toBe(2);
    expect(response.body.options.map((option) => option.percent)).toEqual([50, 50]);
  });

  test("rejects an option from another dilemma", async () => {
    const [otherOption] = secondDilemma.Options;
    const response = await newPlayer()
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: otherOption.id })
      .expect(400);

    expect(response.body.error).toBe("This option is not part of this dilemma.");
  });

  test("rejects a vote without an option", async () => {
    await newPlayer().post(`/api/dilemmas/${firstDilemma.id}/votes`).send({}).expect(400);
  });

  test("rejects an option ID that is not a whole number or a string of digits", async () => {
    const [doNothing] = firstDilemma.Options;
    const badOptionIds = [
      { toString: 1 },
      [doNothing.id],
      `${doNothing.id}e0`,
      ` ${doNothing.id}`,
      `${doNothing.id}.0`,
      `0x${doNothing.id}`,
      true,
      -doNothing.id,
      1.5,
    ];
    for (const optionId of badOptionIds) {
      await newPlayer()
        .post(`/api/dilemmas/${firstDilemma.id}/votes`)
        .send({ optionId })
        .expect(400);
    }
  });

  test("rejects a dilemma ID that is not a string of digits", async () => {
    const [doNothing] = firstDilemma.Options;
    const badDilemmaIds = [`${firstDilemma.id}e0`, `0x${firstDilemma.id}`, `${firstDilemma.id}.0`];
    for (const dilemmaId of badDilemmaIds) {
      await newPlayer()
        .post(`/api/dilemmas/${dilemmaId}/votes`)
        .send({ optionId: doNothing.id })
        .expect(400);
    }
  });

  test("sorts the pick into a category once the dilemma has 5 votes", async () => {
    const [doNothing, pullTheLever] = firstDilemma.Options;
    for (const option of [doNothing, pullTheLever, pullTheLever]) {
      await sendVote(newPlayer(), firstDilemma, option).expect(200);
    }

    // 4 votes: too few to sort the pick.
    const fourthVote = await sendVote(newPlayer(), firstDilemma, doNothing).expect(200);
    expect(fourthVote.body.category).toBe("notEnoughData");

    // 5 votes: 3 of 5 (60%) picked "Leave it", so this pick is mainstream.
    const fifthVote = await sendVote(newPlayer(), firstDilemma, doNothing).expect(200);
    expect(fifthVote.body.totalVotes).toBe(5);
    expect(fifthVote.body.category).toBe("mainstream");
  });

  test("accepts an option ID sent as a string of digits", async () => {
    const [doNothing] = firstDilemma.Options;
    const response = await newPlayer()
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: String(doNothing.id) })
      .expect(200);

    expect(response.body.pickedOptionId).toBe(doNothing.id);
  });
});

describe("the player cookie", () => {
  test("does not come before the first vote", async () => {
    const visitor = newPlayer();
    const responses = [
      await visitor.get("/api/dilemmas").expect(200),
      await visitor.get("/api/players/me/summary").expect(200),
      await visitor.get("/api/admin/session").expect(200),
      await visitor.post("/api/suggestions").send({ text: "My cat" }).expect(201),
      await visitor.post("/api/reports").send({ text: "It stopped." }).expect(201),
    ];

    for (const response of responses) {
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
  });

  test("comes with the first vote, for a year, and the next votes keep it", async () => {
    const player = newPlayer();
    const first = await sendVote(player, firstDilemma, firstDilemma.Options[0]).expect(200);
    const second = await sendVote(player, secondDilemma, secondDilemma.Options[0]).expect(200);

    expect(first.headers["set-cookie"]).toHaveLength(1);
    expect(first.headers["set-cookie"][0]).toMatch(/^playerId=.*Max-Age=31536000;.*HttpOnly/);
    expect(second.headers["set-cookie"]).toBeUndefined();
    expect(await Vote.count({ distinct: true, col: "playerId" })).toBe(1);
  });

  test("gets a new ID when its value is not one of ours", async () => {
    const response = await request(app)
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .set("Cookie", "playerId=me")
      .send({ optionId: firstDilemma.Options[0].id })
      .expect(200);

    expect(response.headers["set-cookie"][0]).toMatch(/^playerId=[0-9a-f-]{36};/);
  });
});

describe("POST /api/suggestions", () => {
  test("saves a suggestion that only the admin sees", async () => {
    await newPlayer()
      .post("/api/suggestions")
      .send({ text: "  A trolley is heading toward my cat.  " })
      .expect(201);

    const admin = await loginAsAdmin(app);
    const suggestions = await admin.get("/api/admin/suggestions").expect(200);
    expect(suggestions.body.map((suggestion) => suggestion.text)).toEqual([
      "A trolley is heading toward my cat.",
    ]);
  });

  test("rejects an empty suggestion", async () => {
    await newPlayer().post("/api/suggestions").send({ text: "   " }).expect(400);
  });

  test("removes control and text-direction characters, and turns a line break into a space", async () => {
    // U+202E flips the text direction, U+2066 starts an isolate, U+0007 rings a bell.
    // 300 characters once they are cleaned, so only the clean text counts for the limit.
    const text = "\u202Eturned\u2066 around\u0007\nnext line\u2069\u202C";
    await newPlayer()
      .post("/api/suggestions")
      .send({ text: `${text}${"x".repeat(277)}` })
      .expect(201);

    const admin = await loginAsAdmin(app);
    const suggestions = await admin.get("/api/admin/suggestions").expect(200);
    expect(suggestions.body[0].text).toBe(`turned around next line${"x".repeat(277)}`);
  });

  test("rejects a suggestion of only control and text-direction characters", async () => {
    await newPlayer().post("/api/suggestions").send({ text: "\u202E\u0000\u2066" }).expect(400);
  });

  test.each([
    ["zero-width spaces", "\u200B\u200B"],
    ["a byte order mark and a soft hyphen", "\uFEFF\u00AD"],
    ["blank letters of Hangul and braille", "\u3164\u2800"],
  ])("rejects a suggestion of only characters that nobody can see: %s", async (name, text) => {
    await newPlayer().post("/api/suggestions").send({ text }).expect(400);
  });

  test("keeps an emoji that is joined from others", async () => {
    const text = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
    await newPlayer().post("/api/suggestions").send({ text }).expect(201);

    const admin = await loginAsAdmin(app);
    const suggestions = await admin.get("/api/admin/suggestions").expect(200);
    expect(suggestions.body[0].text).toBe(text);
  });

  test("rejects a suggestion that is too long", async () => {
    await newPlayer()
      .post("/api/suggestions")
      .send({ text: "x".repeat(301) })
      .expect(400);
  });
});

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

    const list = await newPlayer().get("/api/dilemmas");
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
    const player = newPlayer();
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
        },
        {
          id: pullTheLever.id,
          text: "Pull it",
          position: 1,
          trackLabel: "2 people",
          peopleOnTrack: 2,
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

    const list = await newPlayer().get("/api/dilemmas");
    expect(list.body[0].text).toBe("Five or one?");
  });

  test("deleting a dilemma removes it and its votes", async () => {
    const [doNothing] = firstDilemma.Options;
    await newPlayer()
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: doNothing.id });

    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/dilemmas/${firstDilemma.id}`).expect(204);

    const list = await newPlayer().get("/api/dilemmas");
    expect(list.body.map((dilemma) => dilemma.id)).toEqual([secondDilemma.id]);
    expect(await Vote.count()).toBe(0);
  });

  test("deleting a suggestion removes it from the list", async () => {
    const sent = await newPlayer().post("/api/suggestions").send({ text: "An idea" });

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

describe("GET /api/players/me/summary", () => {
  test("lists the player's picks", async () => {
    const player = newPlayer();
    const [doNothing] = firstDilemma.Options;
    await player.post(`/api/dilemmas/${firstDilemma.id}/votes`).send({ optionId: doNothing.id });

    const response = await player.get("/api/players/me/summary").expect(200);

    expect(response.body.answered).toBe(1);
    expect(response.body.picks[0]).toMatchObject({ pickedText: "Leave it", agreePercent: 100 });
    // One vote is not enough to say anything yet.
    expect(response.body.counts.notEnoughData).toBe(1);
  });

  test("gives the key of each dilemma and the position of the pick, for the verdict", async () => {
    const starterDilemma = await createDilemma(
      "Five or your mom?",
      { trackLabel: "5 strangers", peopleOnTrack: 5 },
      { trackLabel: "Your mom", peopleOnTrack: 1 },
      { key: "strangers-or-mom" },
    );
    const player = newPlayer();
    await sendVote(player, firstDilemma, firstDilemma.Options[0]).expect(200);
    await sendVote(player, starterDilemma, starterDilemma.Options[1]).expect(200);

    const response = await player.get("/api/players/me/summary").expect(200);

    expect(response.body.picks).toMatchObject([
      { dilemmaId: firstDilemma.id, key: null, pickedPosition: 0 },
      { dilemmaId: starterDilemma.id, key: "strangers-or-mom", pickedPosition: 1 },
    ]);
  });

  test("gives who was on the picked track, for the group photo", async () => {
    const dilemma = await createDilemma(
      "Two strangers or your dog?",
      { trackLabel: "2 strangers", peopleOnTrack: 2 },
      { trackLabel: "Your dog", peopleOnTrack: 1 },
    );
    const leaves = newPlayer();
    const pulls = newPlayer();
    await sendVote(leaves, dilemma, dilemma.Options[0]).expect(200);
    await sendVote(pulls, dilemma, dilemma.Options[1]).expect(200);

    const left = await leaves.get("/api/players/me/summary").expect(200);
    const pulled = await pulls.get("/api/players/me/summary").expect(200);

    expect(left.body.picks).toMatchObject([{ trackLabel: "2 strangers", peopleOnTrack: 2 }]);
    expect(pulled.body.picks).toMatchObject([{ trackLabel: "Your dog", peopleOnTrack: 1 }]);
  });

  test("sorts the player's picks by how many players agreed", async () => {
    const [firstDoNothing, firstPull] = firstDilemma.Options;
    const [secondDoNothing, secondPull] = secondDilemma.Options;
    const players = Array.from({ length: 6 }, () => newPlayer());

    // First dilemma: 3 of 5 do nothing (60%), 2 of 5 pull (40%).
    const firstPicks = [firstDoNothing, firstPull, firstPull, firstDoNothing, firstDoNothing];
    for (let index = 0; index < firstPicks.length; index++) {
      await sendVote(players[index], firstDilemma, firstPicks[index]).expect(200);
    }
    // Second dilemma: 3 of 6 do nothing and 3 of 6 pull (50% each).
    const secondPicks = [secondDoNothing, secondDoNothing, secondPull, secondPull, secondPull];
    for (let index = 0; index < secondPicks.length; index++) {
      await sendVote(players[index], secondDilemma, secondPicks[index]).expect(200);
    }
    await sendVote(players[5], secondDilemma, secondDoNothing).expect(200);

    const firstPlayer = await players[0].get("/api/players/me/summary").expect(200);
    expect(firstPlayer.body.counts).toEqual({
      mainstream: 1,
      closeCall: 1,
      hotTake: 0,
      notEnoughData: 0,
    });
    expect(firstPlayer.body.picks).toMatchObject([
      { dilemmaId: firstDilemma.id, agreePercent: 60, totalVotes: 5, category: "mainstream" },
      { dilemmaId: secondDilemma.id, agreePercent: 50, totalVotes: 6, category: "closeCall" },
    ]);

    const secondPlayer = await players[1].get("/api/players/me/summary").expect(200);
    expect(secondPlayer.body.picks).toMatchObject([
      { dilemmaId: firstDilemma.id, agreePercent: 40, category: "hotTake" },
      { dilemmaId: secondDilemma.id, agreePercent: 50, category: "closeCall" },
    ]);
  });

  test("gives the votes behind a percent that rounds to 0, so the client does not show 0%", async () => {
    const [doNothing, pullTheLever] = firstDilemma.Options;
    // 300 players do nothing. The player is the only one who pulls: 1 of 301 is 0.3%.
    await Vote.bulkCreate(
      Array.from({ length: 300 }, (unused, index) => ({
        playerId: `other-player-${index}`,
        dilemmaId: firstDilemma.id,
        optionId: doNothing.id,
      })),
    );
    const player = newPlayer();

    const vote = await sendVote(player, firstDilemma, pullTheLever).expect(200);
    expect(vote.body.options).toEqual([
      { id: doNothing.id, votes: 300, percent: 100 },
      { id: pullTheLever.id, votes: 1, percent: 0 },
    ]);

    const summary = await player.get("/api/players/me/summary").expect(200);
    expect(summary.body.picks).toMatchObject([
      { agreePercent: 0, agreeVotes: 1, totalVotes: 301, category: "hotTake" },
    ]);
  });
});

describe("DELETE /api/players/me", () => {
  test("deletes this player's votes and no others, and the player can vote again", async () => {
    const [doNothing, pullTheLever] = firstDilemma.Options;
    const other = newPlayer();
    await sendVote(other, firstDilemma, doNothing).expect(200);
    const player = newPlayer();
    await sendVote(player, firstDilemma, doNothing).expect(200);
    await sendVote(player, secondDilemma, secondDilemma.Options[0]).expect(200);

    const deleted = await player.delete("/api/players/me").expect(204);

    expect(deleted.headers["set-cookie"][0]).toMatch(/^playerId=;.*Expires=Thu, 01 Jan 1970/);
    expect(await Vote.count()).toBe(1);
    const list = await player.get("/api/dilemmas").expect(200);
    expect(list.body.map((dilemma) => dilemma.pickedOptionId)).toEqual([null, null]);
    expect((await player.get("/api/players/me/summary").expect(200)).body.answered).toBe(0);

    // One vote for each player, also after the delete.
    const vote = await sendVote(player, firstDilemma, pullTheLever).expect(200);
    expect(vote.body).toMatchObject({ pickedOptionId: pullTheLever.id, totalVotes: 2 });
    const summary = await other.get("/api/players/me/summary").expect(200);
    expect(summary.body.answered).toBe(1);
  });

  test("works without votes, and a second time", async () => {
    await sendVote(newPlayer(), firstDilemma, firstDilemma.Options[0]).expect(200);
    const visitor = newPlayer();

    await visitor.delete("/api/players/me").expect(204);
    await visitor.delete("/api/players/me").expect(204);

    expect(await Vote.count()).toBe(1);
  });

  test("another site can not do it", async () => {
    const player = newPlayer();
    await sendVote(player, firstDilemma, firstDilemma.Options[0]).expect(200);

    await player.delete("/api/players/me").set("Sec-Fetch-Site", "cross-site").expect(403);

    expect(await Vote.count()).toBe(1);
  });
});

describe("the shares of a dilemma", () => {
  test("add up to 100, also when both end on a half", async () => {
    const [doNothing, pullTheLever] = firstDilemma.Options;
    // With the player's vote, 199 of 200 do nothing (99.5%) and 1 of 200 pulls (0.5%).
    await Vote.bulkCreate(
      Array.from({ length: 199 }, (unused, index) => ({
        playerId: `other-player-${index}`,
        dilemmaId: firstDilemma.id,
        optionId: index === 0 ? pullTheLever.id : doNothing.id,
      })),
    );
    const player = newPlayer();

    const vote = await sendVote(player, firstDilemma, doNothing).expect(200);
    expect(vote.body.options.map(({ percent }) => percent)).toEqual([99, 1]);

    const summary = await player.get("/api/players/me/summary").expect(200);
    expect(summary.body.picks[0].agreePercent).toBe(99);
  });
});

describe("classifyPick", () => {
  test("sorts picks by how many players agreed", () => {
    expect(classifyPick(100, 4)).toBe("notEnoughData");
    expect(classifyPick(75, 10)).toBe("mainstream");
    expect(classifyPick(60, 10)).toBe("mainstream");
    expect(classifyPick(50, 10)).toBe("closeCall");
    expect(classifyPick(40, 10)).toBe("hotTake");
    expect(classifyPick(10, 10)).toBe("hotTake");
  });
});

test("unknown API paths return JSON 404", async () => {
  const response = await request(app).get("/api/nope").expect(404);
  expect(response.body.error).toBeTruthy();
});

test("no browser or proxy may keep an answer of the API", async () => {
  const response = await newPlayer().get("/api/dilemmas").expect(200);
  expect(response.headers["cache-control"]).toBe("no-store");
});

describe("a change that comes from another site", () => {
  function sendFrom(site) {
    const post = request(app).post("/api/suggestions").send({ text: "My cat" });
    return site ? post.set("Sec-Fetch-Site", site) : post;
  }

  test.each(["cross-site", "same-site", "none"])("is refused: %s", async (site) => {
    await sendFrom(site).expect(403);
  });

  test("but the game's own page, and a browser that does not say it, can send", async () => {
    await sendFrom("same-origin").expect(201);
    await sendFrom(null).expect(201);
  });
});

// The JSON parser's own messages are for developers, such as "Expected property name or '}' in
// JSON at position 1", "request entity too large" and "unsupported charset".
describe("a body that the server cannot read", () => {
  test("answers broken JSON with a plain message", async () => {
    const response = await newPlayer()
      .post("/api/suggestions")
      .set("Content-Type", "application/json")
      .send("{broken")
      .expect(400);

    expect(response.body.error).toBe(
      "The server could not read this request. Reload the page and try again.",
    );
  });

  test("answers a body over 10 kB with a plain message", async () => {
    const response = await newPlayer()
      .post("/api/suggestions")
      .send({ text: "x".repeat(11000) })
      .expect(413);

    expect(response.body.error).toBe("This request is too big. Send less text and try again.");
  });

  test("answers an unknown charset with a plain message", async () => {
    const response = await newPlayer()
      .post("/api/suggestions")
      .set("Content-Type", "application/json; charset=KLINGON")
      .send('{"text":"A dilemma"}')
      .expect(415);

    expect(response.body.error).toBe(
      "The server could not read this request. Reload the page and try again.",
    );
  });

  test("answers an unknown content encoding with a plain message", async () => {
    const response = await newPlayer()
      .post("/api/suggestions")
      .set("Content-Type", "application/json")
      .set("Content-Encoding", "br-nope")
      .send('{"text":"A dilemma"}')
      .expect(415);

    expect(response.body.error).toBe(
      "The server could not read this request. Reload the page and try again.",
    );
  });
});
