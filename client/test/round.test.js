// The rules of the game: what each event does (client/src/components/play/round.js).
import { describe, expect, test } from "vitest";
import { getNextIndex, play, startGame } from "../src/components/play/round.js";

const LEAVE = 0;
const PULL = 1;

// Three dilemmas as the API sends them. The answers of dilemma 10 are 100 ("Leave it") and 101 ("Pull it").
const DILEMMAS = [10, 20, 30].map((id) => ({
  id,
  pickedOptionId: null,
  options: [LEAVE, PULL].map((position) => ({
    id: id * 10 + position,
    position,
    trackLabel: position === LEAVE ? "5 people" : "1 person",
    peopleOnTrack: position === LEAVE ? 5 : 1,
  })),
}));

const newGame = () => startGame(DILEMMAS, "oslo");
const playAll = (game, ...events) => events.reduce(play, game);

const pick = (optionId) => ({ type: "picked", optionId });
const saved = (pickedOptionId) => ({
  type: "vote saved",
  results: { pickedOptionId, options: [] },
});
const HIT = { type: "hit" };
const ARRIVED = { type: "arrived" };
const REWIND = [{ type: "rewind pressed" }, { type: "rewind ended" }];
const goOn = (tram = "oslo") => ({ type: "went on", tram });
// A whole round: the press, the answer of the server, the hit and the way to the next dilemma.
const wholeRound = (optionId) => [pick(optionId), saved(optionId), HIT, goOn(), ARRIVED];

describe("the start", () => {
  test("a new game starts open, on the first dilemma", () => {
    expect(newGame()).toMatchObject({
      currentIndex: 0,
      phase: "open",
      tram: "oslo",
      results: null,
    });
  });

  test("a reload goes on at the first dilemma without an answer", () => {
    const [first, ...others] = DILEMMAS;
    const game = startGame([{ ...first, pickedOptionId: 100 }, ...others], "oslo");
    expect(game.currentIndex).toBe(1);
  });
});

describe("a vote", () => {
  test("the tram drives at the press, before the server has answered", () => {
    expect(play(newGame(), pick(101))).toMatchObject({
      phase: "driving",
      pickedOptionId: 101,
      results: null,
    });
  });

  test("the hit and the answer of the server can come in any order", () => {
    const early = playAll(newGame(), pick(101), saved(101), HIT);
    const late = playAll(newGame(), pick(101), HIT, saved(101));
    expect(early).toEqual(late);
    expect(early).toMatchObject({ phase: "hit", results: { pickedOptionId: 101 } });
    expect(early.dilemmas[0].pickedOptionId).toBe(101);
  });

  test("an answer counts while the tram still arrives", () => {
    const arriving = playAll(newGame(), pick(100), saved(100), HIT, goOn(), pick(201));
    expect(arriving).toMatchObject({ phase: "driving", pickedOptionId: 201, isArriving: true });
    expect(play(arriving, ARRIVED)).toMatchObject({ phase: "driving", isArriving: false });
  });

  test("a failed vote opens the dilemma again and says why", () => {
    const game = playAll(newGame(), pick(101), HIT, { type: "vote failed", text: "No line." });
    expect(game).toMatchObject({
      phase: "open",
      pickedOptionId: null,
      message: { tone: "error", text: "No line." },
    });
    expect(game.dilemmas).toEqual(DILEMMAS);
  });

  test("the error goes at the next answer, and at a press for another tram", () => {
    const failed = playAll(newGame(), pick(101), { type: "vote failed", text: "No line." });
    expect(play(failed, pick(101)).message).toBeNull();
    expect(play(failed, { type: "tram pressed" }).message).toBeNull();
    expect(play(failed, { type: "pointed", optionId: 100 }).message).not.toBeNull();
  });

  test("a dilemma that the admin removed goes from the list, and the next one is there with no drive", () => {
    const game = playAll(newGame(), pick(101), { type: "dilemma removed" });
    expect(game.dilemmas.map(({ id }) => id)).toEqual([20, 30]);
    expect(game).toMatchObject({
      currentIndex: 0,
      phase: "open",
      isArriving: false,
      previousRound: null,
      message: { tone: "info" },
    });
  });
});

describe("a rewind", () => {
  const atResults = playAll(newGame(), pick(101), saved(101), HIT);

  test("the pick and its results stay until the drive has run back", () => {
    expect(play(atResults, REWIND[0])).toMatchObject({
      phase: "rewinding",
      pickedOptionId: 101,
      results: { pickedOptionId: 101 },
    });
  });

  test("then the dilemma is open again, and the list keeps the old vote until the new one", () => {
    const game = playAll(atResults, ...REWIND);
    expect(game).toMatchObject({ phase: "rewound", pickedOptionId: null, results: null });
    expect(game.dilemmas[0].pickedOptionId).toBe(101);
    const pickedAgain = playAll(game, pick(100), saved(100), HIT);
    expect(pickedAgain).toMatchObject({ phase: "hit", results: { pickedOptionId: 100 } });
    expect(pickedAgain.dilemmas[0].pickedOptionId).toBe(100);
  });
});

describe("the way to the next dilemma", () => {
  test("the tram drives on from this round, one tile further", () => {
    const game = playAll(newGame(), pick(100), saved(100), HIT, goOn());
    expect(game).toMatchObject({
      currentIndex: 1,
      phase: "open",
      pickedOptionId: null,
      results: null,
      tile: 1,
      steps: 0,
      isArriving: true,
      previousRound: { pickedSide: "top", tram: "oslo" },
    });
    expect(game.previousRound.stakes.top.people).toBe(5);
  });

  test("after a pull the tracks are one step lower", () => {
    const game = playAll(newGame(), ...wholeRound(101), ...wholeRound(200), ...wholeRound(301));
    expect(game.steps).toBe(2);
  });

  test("after a derail another tram goes on, and the round before keeps its own", () => {
    const game = playAll(newGame(), pick(101), saved(101), HIT, goOn("lisbon"));
    expect(game).toMatchObject({ tram: "lisbon", previousRound: { tram: "oslo" } });
  });

  test("after the last dilemma comes the end screen", () => {
    const atLast = playAll(newGame(), ...wholeRound(100), ...wholeRound(200));
    expect(getNextIndex(atLast)).toBe(3);
    expect(playAll(atLast, ...wholeRound(300)).currentIndex).toBe(3);
  });
});

describe("from the end screen", () => {
  const atEnd = playAll(newGame(), ...wholeRound(100), ...wholeRound(201), ...wholeRound(300));

  test("a dilemma opens again with its last vote, and the way back is the end screen", () => {
    const game = play(atEnd, { type: "jumped", index: 1, dilemmas: atEnd.dilemmas });
    expect(game).toMatchObject({ currentIndex: 1, phase: "open", isArriving: false });
    expect(game.dilemmas[1].pickedOptionId).toBe(201);
    expect(getNextIndex(game)).toBe(3);
  });

  test("a new game has no answers and another tram", () => {
    const game = play(atEnd, { type: "started over", tram: "melbourne" });
    expect(game).toMatchObject({ currentIndex: 0, tram: "melbourne", phase: "open" });
    expect(game).toEqual(startGame(DILEMMAS, "melbourne"));
  });
});

test("the tram changes to that of the next city", () => {
  expect(play(newGame(), { type: "tram changed", tram: "lisbon" }).tram).toBe("lisbon");
});

test("another dilemma forgets which answer the player pointed at, a failed vote does not", () => {
  const pointing = playAll(newGame(), { type: "pointed", optionId: 100 }, pick(100));
  expect(play(pointing, { type: "vote failed", text: "No line." }).pointedOptionId).toBe(100);
  expect(playAll(pointing, saved(100), HIT, goOn()).pointedOptionId).toBeNull();
});
