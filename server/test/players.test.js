// The summary of a player's picks, and the delete of the answers.
import { beforeEach, describe, expect, test } from "vitest";
import app from "../src/app.js";
import { Vote } from "../src/models/index.js";
import { createDilemma } from "../src/services/dilemmas.js";
import { newPlayer, sendVote, startNewGame } from "./helpers.js";

let firstDilemma;
let secondDilemma;

beforeEach(async () => {
  ({ firstDilemma, secondDilemma } = await startNewGame());
});

describe("GET /api/players/me/summary", () => {
  test("lists the player's picks", async () => {
    const player = newPlayer(app);
    const [doNothing] = firstDilemma.Options;
    await sendVote(player, firstDilemma, doNothing).expect(200);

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
    const player = newPlayer(app);
    await sendVote(player, firstDilemma, firstDilemma.Options[0]).expect(200);
    await sendVote(player, starterDilemma, starterDilemma.Options[1]).expect(200);

    const response = await player.get("/api/players/me/summary").expect(200);

    expect(response.body.picks).toMatchObject([
      { dilemmaId: starterDilemma.id, key: "strangers-or-mom", pickedPosition: 1 },
      { dilemmaId: firstDilemma.id, key: null, pickedPosition: 0 },
    ]);
  });

  test("gives who was on each track, for the group photo and the hottest takes", async () => {
    const dilemma = await createDilemma(
      "Two strangers or your dog?",
      { trackLabel: "2 strangers", peopleOnTrack: 2 },
      { trackLabel: "Your dog", peopleOnTrack: 1 },
    );
    const leaves = newPlayer(app);
    const pulls = newPlayer(app);
    await sendVote(leaves, dilemma, dilemma.Options[0]).expect(200);
    await sendVote(pulls, dilemma, dilemma.Options[1]).expect(200);

    const left = await leaves.get("/api/players/me/summary").expect(200);
    const pulled = await pulls.get("/api/players/me/summary").expect(200);

    expect(left.body.picks).toMatchObject([
      { trackLabel: "2 strangers", peopleOnTrack: 2, savedTrackLabel: "Your dog" },
    ]);
    expect(pulled.body.picks).toMatchObject([
      { trackLabel: "Your dog", peopleOnTrack: 1, savedTrackLabel: "2 strangers" },
    ]);
  });

  test("sorts the player's picks by how many players agreed", async () => {
    const [firstDoNothing, firstPull] = firstDilemma.Options;
    const [secondDoNothing, secondPull] = secondDilemma.Options;
    const players = Array.from({ length: 6 }, () => newPlayer(app));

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
    const player = newPlayer(app);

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
    const other = newPlayer(app);
    await sendVote(other, firstDilemma, doNothing).expect(200);
    const player = newPlayer(app);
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
    await sendVote(newPlayer(app), firstDilemma, firstDilemma.Options[0]).expect(200);
    const visitor = newPlayer(app);

    await visitor.delete("/api/players/me").expect(204);
    await visitor.delete("/api/players/me").expect(204);

    expect(await Vote.count()).toBe(1);
  });

  test("another site can not do it", async () => {
    const player = newPlayer(app);
    await sendVote(player, firstDilemma, firstDilemma.Options[0]).expect(200);

    await player.delete("/api/players/me").set("Sec-Fetch-Site", "cross-site").expect(403);

    expect(await Vote.count()).toBe(1);
  });
});
