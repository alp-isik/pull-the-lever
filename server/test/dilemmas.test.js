// The list of dilemmas that a player gets, and what makes a dilemma whole.
import { beforeEach, describe, expect, test } from "vitest";
import app from "../src/app.js";
import { Dilemma, Option } from "../src/models/index.js";
import { createDilemma } from "../src/services/dilemmas.js";
import { loginAsAdmin, newPlayer, sendVote, startNewGame } from "./helpers.js";

let firstDilemma;

beforeEach(async () => {
  ({ firstDilemma } = await startNewGame());
});

// A valid body for POST /api/admin/dilemmas.
const newDilemma = {
  text: "A trolley is heading toward three people. Pull the lever and it hits two.",
  doNothing: { trackLabel: " 3 people ", peopleOnTrack: 3 },
  pullTheLever: { trackLabel: "2 people", peopleOnTrack: 2 },
};

describe("GET /api/dilemmas", () => {
  test("returns every dilemma with its tracks", async () => {
    const response = await newPlayer(app).get("/api/dilemmas").expect(200);

    expect(response.body).toHaveLength(2);
    expect(response.body[0].text).toBe("Five or one?");
    expect(response.body[0].pickedOptionId).toBeNull();
    expect(response.body[0].options).toMatchObject([
      { text: "Leave it", position: 0, trackLabel: "5 people", peopleOnTrack: 5 },
      { text: "Pull it", position: 1, trackLabel: "1 person", peopleOnTrack: 1 },
    ]);
  });

  test("returns the player's pick after a vote, so a reload resumes the game", async () => {
    const player = newPlayer(app);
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

    const response = await newPlayer(app).get("/api/dilemmas").expect(200);

    expect(response.body.map(({ text }) => text)).toEqual(["Five or one?", "Two or one?"]);
  });
});

describe("the key, the credit and the outcomes of a starter dilemma", () => {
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
    const list = await newPlayer(app).get("/api/dilemmas").expect(200);
    expect(list.body.map(({ key, credit }) => ({ key, credit }))).toEqual([
      { key: null, credit: null },
      { key: null, credit: null },
      { key: "strangers-or-dog", credit: "Based on the Moral Machine, 2018" },
    ]);
  });

  test("each option says what it did, and nothing in a dilemma without a key", async () => {
    const list = await newPlayer(app).get("/api/dilemmas").expect(200);
    const outcomes = list.body.map(({ options }) => options.map(({ outcome }) => outcome));
    expect(outcomes).toEqual([
      [null, null],
      [null, null],
      [
        "Two strangers are gone. Your dog wags its tail.",
        "Your dog is gone. Two strangers say sorry.",
      ],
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
    expect(edited.options[1].outcome).toBe("Your dog is gone. Two strangers say sorry.");
  });

  test("go when the admin puts something else on a track", async () => {
    const otherAnimal = { trackLabel: "Your cat", peopleOnTrack: 1 };
    const edited = await editStarterDilemma({ pullTheLever: otherAnimal });
    expect(edited).toMatchObject({ key: null, credit: null });
    expect(edited.options[1]).toMatchObject({ ...otherAnimal, outcome: null });
  });

  test("go when the admin changes the number of people", async () => {
    const edited = await editStarterDilemma({
      doNothing: { trackLabel: "2 strangers", peopleOnTrack: 3 },
    });
    expect(edited).toMatchObject({ key: null, credit: null });
  });
});
