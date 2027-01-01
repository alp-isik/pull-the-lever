// Plays the game (round.js) in the browser: the votes go to the server, the timer of the hit runs, the pictures of the
// next round load, and the browser keeps the tram and the last dilemma.
//
// After a derail there are two trams until the next question: game.tram is the one in the scene, and getTram() in
// trams.js already gives the next one.
import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { sendVote } from "../../api.js";
import { announce } from "../../browser/announce.js";
import { showPageTop } from "../../browser/pageStart.js";
import preloadPhoto from "../photo/preloadPhoto.js";
import { saveLastDilemma } from "../report/lastDilemma.js";
import { isDerailed } from "../scene/cast/lineup.js";
import { getTileNumber } from "../scene/land/backdrops.js";
import { getResultsDelaySeconds } from "../scene/motion/timing.js";
import {
  loadBackdrop,
  loadTram,
  preloadScene,
  waitForPictures,
} from "../scene/pictures/loading.js";
import { changeTram, getTram, keepTram } from "../scene/tram/trams.js";
import { keepPick } from "./dilemmaList.js";
import { getNextIndex, play, startGame } from "./round.js";
import { getSide, getStakes } from "./sides.js";
import usePictureOrder from "./usePictureOrder.js";
import { getVoteErrorMessage } from "./voteTexts.js";

const REWOUND_TEXT = "The dilemma is open again. Pick a track.";

// What the game waits for, next to the ID of a dilemma.
export const NEXT_DILEMMA = "next dilemma";
export const NEW_GAME = "new game";

// loadedDilemmas: from the server, each with the player's pick. Returns:
// - game: see startGame in round.js. dispatch(event) tells it what the scene and the cards did.
// - canDollsReact, canSceneMove: the tram has arrived, and the pictures of the faces, or all of them, are there.
// - arePicturesReady, picturesToLoad, isSceneWhole, showScene: see usePictureOrder.js.
// - waitingFor: what waits for its pictures now: NEXT_DILEMMA, NEW_GAME, the ID of an answered dilemma that opens again, or
//   null.
// - pickOption, rewind, openQuestion, goToNextDilemma, jumpTo, replay, startOver: what the player does.
export default function useRound(loadedDilemmas) {
  const [game, dispatch] = useReducer(play, null, () => startGame(loadedDilemmas, getTram()));
  const { dilemmas, currentIndex, phase, pickedOptionId, pointedOptionId, tram, tile } = game;
  preloadScene(tram);
  // null on the end screen, and when the game has no dilemmas.
  const dilemma = dilemmas[currentIndex] ?? null;

  const isInUse = pointedOptionId !== null || pickedOptionId !== null;
  const { picturesToLoad, areFacesReady, arePicturesReady, askAgain, isSceneWhole, showScene } =
    usePictureOrder(dilemma !== null, isInUse);
  const canDollsReact = areFacesReady && !game.isArriving;
  const canSceneMove = arePicturesReady && !game.isArriving;

  // The backdrop that the next tram drives into after a derail, as a promise, or null.
  const nextBackdrop = useRef(null);
  // The wait for a backdrop that runs now, as { target }, or null. A newer one, or a rewind, takes its place.
  const openWait = useRef(null);
  // The target of that wait, for the page.
  const [waitingFor, setWaitingFor] = useState(null);
  const isPageOpen = useRef(false);
  useEffect(() => {
    isPageOpen.current = true;
    return () => {
      isPageOpen.current = false;
    };
  }, []);

  // A problem report tells which dilemma the player saw last.
  const dilemmaId = dilemma?.id;
  useEffect(() => {
    if (dilemmaId !== undefined) {
      saveLastDilemma({ id: dilemmaId, number: currentIndex + 1 });
    }
  }, [dilemmaId, currentIndex]);

  // A timer, not the end of an animation, so a missing one can never keep the player from going on.
  const isDriving = phase === "driving" && canSceneMove;
  const waitForHit = useEffectEvent(() =>
    setTimeout(
      () => dispatch({ type: "hit" }),
      getResultsDelaySeconds(getStakes(dilemma.options)) * 1000,
    ),
  );
  useEffect(() => {
    if (!isDriving) {
      return;
    }
    const timer = waitForHit();
    return () => clearTimeout(timer);
  }, [isDriving]);

  // A vote, from the press on an answer to its results. The tram does not wait for the server: the results
  // come in while it drives.
  async function pickOption(optionId) {
    askAgain();
    dispatch({ type: "picked", optionId });
    let results;
    try {
      results = await sendVote(dilemma.id, optionId);
    } catch (error) {
      handleVoteError(error);
      return;
    }
    // The game of the next page has started from the tram of this round.
    if (!isPageOpen.current) {
      return;
    }
    dispatch({ type: "vote saved", results });
    prepareNextRound(optionId);
  }

  function handleVoteError(error) {
    // The player is on another page now, which keeps its focus and its scroll.
    if (!isPageOpen.current) {
      return;
    }
    // 404: every vote on this dilemma would fail.
    if (error.status === 404) {
      moveTo({ type: "dilemma removed" });
      return;
    }
    dispatch({ type: "vote failed", text: getVoteErrorMessage(error) });
  }

  // Loads what comes after this round. After a derail, the game has another tram at once.
  function prepareNextRound(votedOptionId) {
    const isLastDilemma = getNextIndex(game) === dilemmas.length;
    if (isLastDilemma) {
      preloadPhoto(keepPick(dilemmas, dilemma.id, votedOptionId));
    }
    const { options } = dilemma;
    if (!isDerailed(getStakes(options), getSide(options, votedOptionId))) {
      return;
    }
    const crashedTram = getTram();
    const nextTram = changeTram();
    if (!isLastDilemma) {
      loadTram(nextTram);
      nextBackdrop.current = loadBackdrop(nextTram, getTileNumber(tile, 1), crashedTram);
    }
  }

  // flushSync draws the new dilemma at once, so its question can take the focus. The end screen has
  // no heading yet: it takes the focus itself when its numbers have loaded.
  function moveTo(event) {
    flushSync(() => dispatch(event));
    showPageTop();
  }

  function setOpenWait(wait) {
    openWait.current = wait;
    setWaitingFor(wait?.target ?? null);
  }

  // Waits for the backdrop of the next scene. Returns false when the player has left the page meanwhile, or pressed
  // something that ended this wait.
  async function waitForBackdrop(backdrop, target) {
    const wait = { target };
    setOpenWait(wait);
    await waitForPictures([backdrop]);
    if (openWait.current !== wait || !isPageOpen.current) {
      return false;
    }
    setOpenWait(null);
    return true;
  }

  // After a derail the game had another tram already. The one in the scene stays, and gets whole again.
  function takeTramBack() {
    keepTram(tram);
    nextBackdrop.current = null;
  }

  async function goToNextDilemma() {
    if (openWait.current) {
      return;
    }
    const canMoveOn = await waitForBackdrop(nextBackdrop.current, NEXT_DILEMMA);
    if (canMoveOn) {
      nextBackdrop.current = null;
      moveTo({ type: "went on", tram: getTram() });
    }
  }

  // Runs the same question back, for a wrong press. The results hide, and the scene plays the drive backwards. It also
  // ends the wait for the next question.
  function rewind() {
    setOpenWait(null);
    takeTramBack();
    dispatch({ type: "rewind pressed" });
    showPageTop();
  }

  // The scene is back at the moment before the vote.
  function openQuestion() {
    dispatch({ type: "rewind ended" });
    announce(REWOUND_TEXT);
  }

  // Opens a question from the end screen, or the end screen itself: the index past the end of list.
  function jumpTo(index, list = dilemmas) {
    if (openWait.current) {
      return;
    }
    takeTramBack();
    moveTo({ type: "jumped", index, dilemmas: list });
  }

  // From the end screen, where no scene is open, so its pictures load first. Of two such presses the last one counts.
  async function replay(id) {
    if (openWait.current?.target === NEW_GAME) {
      return;
    }
    const canMoveOn = await waitForBackdrop(loadBackdrop(tram, tile), id);
    if (canMoveOn) {
      jumpTo(dilemmas.findIndex((item) => item.id === id));
    }
  }

  // A new game from the end screen, with another tram. The server has none of the player's answers now, so it also takes
  // the place of a question that waits to open again.
  async function startOver() {
    if (openWait.current?.target === NEW_GAME) {
      return;
    }
    const nextTram = changeTram();
    const canMoveOn = await waitForBackdrop(loadBackdrop(nextTram, 0), NEW_GAME);
    if (canMoveOn) {
      moveTo({ type: "started over", tram: nextTram });
    }
  }

  return {
    game,
    dispatch,
    canSceneMove,
    arePicturesReady,
    picturesToLoad,
    canDollsReact,
    isSceneWhole,
    showScene,
    waitingFor,
    pickOption,
    rewind,
    openQuestion,
    goToNextDilemma,
    jumpTo,
    replay,
    startOver,
  };
}
