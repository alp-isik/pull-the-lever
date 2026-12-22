// A vote, its results, and the cookie that comes with it.
import { beforeEach, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { Vote } from "../src/models/index.js";
import { classifyPick } from "../src/services/results.js";
import { newPlayer, sendVote, startNewGame } from "./helpers.js";

let firstDilemma;
let secondDilemma;

beforeEach(async () => {
  ({ firstDilemma, secondDilemma } = await startNewGame());
});

describe("POST /api/dilemmas/:id/votes", () => {
  test("saves the vote and returns the results", async () => {
    const [doNothing] = firstDilemma.Options;
    const response = await newPlayer(app)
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
    const player = newPlayer(app);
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
    await newPlayer(app)
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: doNothing.id });
    const response = await newPlayer(app)
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: pullTheLever.id });

    expect(response.body.totalVotes).toBe(2);
    expect(response.body.options.map((option) => option.percent)).toEqual([50, 50]);
  });

  test("rejects an option from another dilemma", async () => {
    const [otherOption] = secondDilemma.Options;
    const response = await newPlayer(app)
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: otherOption.id })
      .expect(400);

    expect(response.body.error).toBe("This option is not part of this dilemma.");
  });

  test("rejects a vote without an option", async () => {
    await newPlayer(app).post(`/api/dilemmas/${firstDilemma.id}/votes`).send({}).expect(400);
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
      await newPlayer(app)
        .post(`/api/dilemmas/${firstDilemma.id}/votes`)
        .send({ optionId })
        .expect(400);
    }
  });

  test("rejects a dilemma ID that is not a string of digits", async () => {
    const [doNothing] = firstDilemma.Options;
    const badDilemmaIds = [`${firstDilemma.id}e0`, `0x${firstDilemma.id}`, `${firstDilemma.id}.0`];
    for (const dilemmaId of badDilemmaIds) {
      await newPlayer(app)
        .post(`/api/dilemmas/${dilemmaId}/votes`)
        .send({ optionId: doNothing.id })
        .expect(400);
    }
  });

  test("sorts the pick into a category once the dilemma has 5 votes", async () => {
    const [doNothing, pullTheLever] = firstDilemma.Options;
    for (const option of [doNothing, pullTheLever, pullTheLever]) {
      await sendVote(newPlayer(app), firstDilemma, option).expect(200);
    }

    // 4 votes: too few to sort the pick.
    const fourthVote = await sendVote(newPlayer(app), firstDilemma, doNothing).expect(200);
    expect(fourthVote.body.category).toBe("notEnoughData");

    // 5 votes: 3 of 5 (60%) picked "Leave it", so this pick is mainstream.
    const fifthVote = await sendVote(newPlayer(app), firstDilemma, doNothing).expect(200);
    expect(fifthVote.body.totalVotes).toBe(5);
    expect(fifthVote.body.category).toBe("mainstream");
  });

  test("accepts an option ID sent as a string of digits", async () => {
    const [doNothing] = firstDilemma.Options;
    const response = await newPlayer(app)
      .post(`/api/dilemmas/${firstDilemma.id}/votes`)
      .send({ optionId: String(doNothing.id) })
      .expect(200);

    expect(response.body.pickedOptionId).toBe(doNothing.id);
  });
});

describe("the player cookie", () => {
  test("does not come before the first vote", async () => {
    const visitor = newPlayer(app);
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
    const player = newPlayer(app);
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
    const player = newPlayer(app);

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
