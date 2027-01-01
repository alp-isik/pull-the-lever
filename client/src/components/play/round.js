// The rules of the game, from the first question to the end screen: play(game, event) gives the game after something
// happened. useRound.js tells it what happened, and Game.jsx shows the game.
//
// The phases of one round, and what can happen in each:
// 1. "open": the player can pick, point at an answer and change the tram.
//    > picked: "driving"
// 2. "driving": from the press until the hit. The tram sets off when it has arrived and its pictures are there.
//    > hit: "hit"
// 3. "hit": the results show, when the server has answered.
//    > went on: "open", on the next question. > rewind pressed: "rewinding"
// 4. "rewinding": the drive runs back. The pick and its results stay until it is over.
//    > rewind ended: "rewound"
// 5. "rewound": the same as "open", but the scene knows that the lever is back already.
//    > picked: "driving"
// The answer of the server comes in the phase "driving" or "hit": see "vote saved", "vote failed" and "dilemma removed".
import { getTileNumber } from "../scene/land/backdrops.js";
import { findUnansweredIndex, keepPick } from "./dilemmaList.js";
import { getSide, getStakes } from "./sides.js";

// pickedOptionId: the pick of this round, from the press on. Each dilemma in the list has one too: the vote that the
// server keeps.
const NO_ANSWER = { phase: "open", pickedOptionId: null, results: null };

const REMOVED_DILEMMA_MESSAGE = {
  tone: "info",
  text: "That dilemma was removed. Here's the next one.",
};

// dilemmas: from the server, each with the player's pick. tram: the one that the browser saved (trams.js).
export function startGame(dilemmas, tram) {
  return {
    ...NO_ANSWER,
    dilemmas,
    // Of the dilemma on the page. Past the last one, it is the end screen.
    currentIndex: findUnansweredIndex(dilemmas),
    // The option under the mouse, the finger or the keyboard focus, or null.
    pointedOptionId: null,
    // The tram in the scene. After a derail the next one shows when the player goes on.
    tram,
    // The panorama tile of this dilemma's scene. Each next dilemma goes on to the next tile.
    tile: 0,
    // How many steps down the tracks have gone: one for each pull (geometry.js: STEP).
    steps: 0,
    // The round before, as { stakes, pickedSide, tram }, when the tram drives on from it, or null.
    previousRound: null,
    // True until the tram is at this dilemma's tile. An answer counts at once, but the tram takes it only there.
    isArriving: false,
    // A short message under the answers, as { tone, text }, or null.
    message: null,
  };
}

export function getNextIndex({ dilemmas, currentIndex }) {
  return findUnansweredIndex(dilemmas, currentIndex);
}

// Another dilemma, or the end screen when index is past the last one. The tram stands there already.
function openAt(game, index) {
  return {
    ...game,
    ...NO_ANSWER,
    currentIndex: index,
    pointedOptionId: null,
    previousRound: null,
    isArriving: false,
    message: null,
  };
}

// The tram drives on from this round to the next dilemma.
function goOn(game, nextTram) {
  const { options } = game.dilemmas[game.currentIndex];
  const pickedSide = getSide(options, game.pickedOptionId);
  return {
    ...openAt(game, getNextIndex(game)),
    tram: nextTram,
    tile: getTileNumber(game.tile, 1),
    steps: pickedSide === "bottom" ? game.steps + 1 : game.steps,
    previousRound: { stakes: getStakes(options), pickedSide, tram: game.tram },
    isArriving: true,
  };
}

function takeResults(game, results) {
  const { id } = game.dilemmas[game.currentIndex];
  // The list keeps every pick, as the server sends it after a reload.
  return { ...game, dilemmas: keepPick(game.dilemmas, id, results.pickedOptionId), results };
}

function removeDilemma(game) {
  const dilemmas = game.dilemmas.filter((_, index) => index !== game.currentIndex);
  const nextGame = openAt({ ...game, dilemmas }, findUnansweredIndex(dilemmas));
  return { ...nextGame, message: REMOVED_DILEMMA_MESSAGE };
}

// event: { type }, and what each type names here.
export function play(game, event) {
  switch (event.type) {
    case "pointed":
      return { ...game, pointedOptionId: event.optionId };
    case "tram pressed":
      return { ...game, message: null };
    // The pictures of the next city are there.
    case "tram changed":
      return { ...game, tram: event.tram };
    case "arrived":
      return { ...game, isArriving: false };

    case "picked":
      return { ...game, phase: "driving", pickedOptionId: event.optionId, message: null };
    case "hit":
      return { ...game, phase: "hit" };
    case "vote saved":
      return takeResults(game, event.results);
    case "vote failed":
      return { ...game, ...NO_ANSWER, message: { tone: "error", text: event.text } };
    // The admin deleted the dilemma while the player was on it.
    case "dilemma removed":
      return removeDilemma(game);

    case "rewind pressed":
      return { ...game, phase: "rewinding" };
    case "rewind ended":
      return { ...game, ...NO_ANSWER, phase: "rewound" };

    case "went on":
      return goOn(game, event.tram);
    // To the end screen or back from it, with no drive on the way. The vote of that question stays until a new pick.
    case "jumped":
      return openAt({ ...game, dilemmas: event.dilemmas }, event.index);
    case "started over": {
      const dilemmas = game.dilemmas.map((item) => ({ ...item, pickedOptionId: null }));
      return startGame(dilemmas, event.tram);
    }
    default:
      throw new Error(`Unknown event: ${event.type}`);
  }
}
