import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { changeVote, getDilemmas, sendVote } from "../api.js";
import { announce } from "../browser/announce.js";
import { passFocusToHeading, showPageTop } from "../browser/pageStart.js";
import usePageTitle from "../browser/usePageTitle.js";
import LoadError from "../components/LoadError.jsx";
import Notice from "../components/Notice.jsx";
import preloadPhoto from "../components/photo/preloadPhoto.js";
import AnswerCards from "../components/play/AnswerCards.jsx";
import { findUnansweredIndex, keepPick } from "../components/play/dilemmaList.js";
import Question from "../components/play/Question.jsx";
import { getResultsDelay, getSide, getStakes } from "../components/play/sides.js";
import SummaryScreen from "../components/play/SummaryScreen.jsx";
import usePictureOrder from "../components/play/usePictureOrder.js";
import VoteResults from "../components/play/VoteResults.jsx";
import { describeResults, getVoteErrorMessage } from "../components/play/voteTexts.js";
import { saveLastDilemma } from "../components/report/lastDilemma.js";
import { getAct } from "../components/scene/cast/acts.js";
import { isDerailed } from "../components/scene/cast/lineup.js";
import { getTileNumber } from "../components/scene/land/backdrops.js";
import { getArrivalSeconds } from "../components/scene/motion/drive.js";
import PaintedScene from "../components/scene/PaintedScene.jsx";
import {
  loadBackdrop,
  PicturesToLoad,
  preloadScene,
  preloadTram,
  waitForPictures,
} from "../components/scene/pictures/sprites.js";
import { changeTram, getTram, keepTram } from "../components/scene/tram/trams.js";
import { startMusic, stopMusic } from "../sounds.js";
import { sceneBox, skyRoom } from "../styles/classes.js";

const REMOVED_DILEMMA_MESSAGE = {
  tone: "info",
  text: "That dilemma was removed. Here is the next one.",
};

const SAVING_TEXT = "Saving your vote…";
const REWOUND_TEXT = "The question is open again. Pick a track.";
// While the player is away with the trolley, and in a question where he stays on the track (ride/).
const RIDE_TEXT_ID = "ride-text";
const RIDE_TEXT = "You are on the trolley. Pick when you are back.";
const TRAM_CHANGE_TEXT = "The next trolley is on its way. Pick when it is here.";

// SAVING_TEXT waits at least this long, so it does not flash when there is no drive to wait for.
const SHORTEST_SAVING_WAIT_MS = 500;

export default function PlayPage() {
  // The tram in the scene. The ride (ride/) changes it too. After a derail, the game has another one at once, and
  // it shows when the player moves on (moveTo).
  const [tram, setTram] = useState(getTram);
  // The scene's images start to load while the dilemmas load.
  preloadScene(tram);
  const [dilemmas, setDilemmas] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pickedOptionId, setPickedOptionId] = useState(null);
  // The option under the mouse, the finger or the keyboard focus, before the vote.
  const [pointedOptionId, setPointedOptionId] = useState(null);
  const [results, setResults] = useState(null);
  // True when the tram has hit, and the server has not answered yet.
  const [isAnswerLate, setIsAnswerLate] = useState(false);
  // The results show when the tram hits (see the effect below). Until then they are invisible:
  // they take their room, so the scene does not shrink at the hit, but the Next button can not get
  // the focus, so a fast Enter does not skip the results.
  const [areResultsShown, setAreResultsShown] = useState(false);
  const [loadError, setLoadError] = useState(null);
  // A short message under the answers, as { tone, text }: a failed vote ("error"), or a note
  // ("info"), for example that the admin removed a dilemma. null when there is none.
  const [message, setMessage] = useState(null);
  // Goes up when the tram must start its drive again (restartDrive).
  const [driveCount, setDriveCount] = useState(0);
  // True from a press on "Rewind" until the next pick. The pick and its results stay until the drive has run back
  // in the scene, and then the question is open again (openQuestion).
  const [isRewound, setIsRewound] = useState(false);
  // The panorama tile of this dilemma's scene. Each "Next dilemma" goes on to the next tile.
  const [tile, setTile] = useState(0);
  // How many steps down the tracks have gone: one for each pull (geometry.js: STEP).
  const [steps, setSteps] = useState(0);
  // The round before, as { stakes, pickedSide, tram }, while the tram drives on from it to this
  // dilemma's tile. null after a jump, such as a removed dilemma.
  const [previousRound, setPreviousRound] = useState(null);
  // True while the tram drives on to this dilemma's tile. An answer counts at once, but the tram
  // takes it only when it is there, so a fast click can not skip the drive.
  const [isArriving, setIsArriving] = useState(false);
  // While the player rides away and back (RideButton.jsx): { hasRider, hurry } (useTramChange.js), or
  // null. No answer counts then, because nobody is at the lever.
  const [ride, setRide] = useState(null);
  // When the tram is at this dilemma's tile, and when it hits after the vote, as performance.now().
  const arrivalTime = useRef(0);
  const hitTime = useRef(0);
  // The backdrop that the next tram drives into after a derail, as a promise, or null. And if the game
  // waits for a backdrop now, so a second click on "Next dilemma" or "Play again" does nothing.
  const nextBackdrop = useRef(null);
  const isMovingOn = useRef(false);
  const isPageOpen = useRef(false);
  const questionRef = useRef(null);
  const nextButtonRef = useRef(null);

  const isFinished = dilemmas !== null && dilemmas.length > 0 && currentIndex >= dilemmas.length;
  usePageTitle(isFinished ? "Your results" : "Play");

  function loadDilemmas() {
    return getDilemmas()
      .then((list) => {
        setLoadError(null);
        setDilemmas(list);
        setCurrentIndex(findUnansweredIndex(list, 0));
      })
      .catch((error) => setLoadError(error.message));
  }

  // useEffectEvent lets the effect call loadDilemmas once, at the start, without listing it as a
  // dependency. The "Try again" button calls it too.
  const loadDilemmasOnMount = useEffectEvent(loadDilemmas);
  useEffect(() => {
    loadDilemmasOnMount();
  }, []);

  const isLoaded = dilemmas !== null;
  const isInUse = pointedOptionId !== null || pickedOptionId !== null;
  const { picturesToLoad, canDollsReact, isReady, whenReady } = usePictureOrder(isLoaded, isInUse);
  useEffect(() => {
    if (isLoaded) {
      passFocusToHeading();
    }
  }, [isLoaded]);

  useEffect(() => {
    isPageOpen.current = true;
    return () => {
      isPageOpen.current = false;
    };
  }, []);

  // The music plays on this page and its end screen.
  useEffect(() => {
    startMusic();
    return stopMusic;
  }, []);

  // A problem report tells which dilemma the player saw last.
  const shownDilemmaId = dilemmas?.[currentIndex]?.id;
  useEffect(() => {
    if (shownDilemmaId !== undefined) {
      saveLastDilemma({ id: shownDilemmaId, number: currentIndex + 1 });
    }
  }, [shownDilemmaId, currentIndex]);

  // When the tram hits: show the results, give the Next button the focus, and let screen
  // readers read the result out (see announce.js). A timer, not the end of the fade-in, so a
  // missing animation can never keep the player from going on.
  const showResults = useEffectEvent(() => {
    flushSync(() => setAreResultsShown(true));
    nextButtonRef.current.focus();
    const texts = describeResults(results, dilemmas[currentIndex], dilemmas);
    const { sentence, details, comparison, credit } = texts;
    announce([sentence, details, comparison, credit].filter((text) => text !== null).join(" "));
  });
  useEffect(() => {
    if (results === null) {
      return;
    }
    const timer = setTimeout(showResults, results.delaySeconds * 1000);
    return () => clearTimeout(timer);
  }, [results]);

  const isSaving = pickedOptionId !== null && results === null;
  useEffect(() => {
    if (!isSaving) {
      return;
    }
    const waitMs = Math.max(hitTime.current - performance.now(), SHORTEST_SAVING_WAIT_MS);
    const timer = setTimeout(() => {
      setIsAnswerLate(true);
      announce(SAVING_TEXT);
    }, waitMs);
    return () => clearTimeout(timer);
  }, [isSaving]);

  useEffect(() => {
    if (!isArriving) {
      return;
    }
    const arrivalSeconds = getArrivalSeconds(previousRound);
    const timer = setTimeout(() => setIsArriving(false), arrivalSeconds * 1000);
    return () => clearTimeout(timer);
  }, [isArriving, previousRound]);

  if (loadError) {
    return (
      <section className="pt-6">
        <LoadError message={loadError} onTryAgain={loadDilemmas} />
      </section>
    );
  }
  if (!dilemmas) {
    return <p className="pt-6 text-muted">Loading the tracks…</p>;
  }
  if (dilemmas.length === 0) {
    return (
      <section className="flex flex-col items-start pt-6">
        <Notice>No dilemmas yet. Come back soon.</Notice>
      </section>
    );
  }
  if (isFinished) {
    return <SummaryScreen onStartOver={startOver} />;
  }

  const dilemma = dilemmas[currentIndex];
  const nextIndex = findUnansweredIndex(dilemmas, currentIndex + 1);
  const isLastDilemma = nextIndex === dilemmas.length;
  const nextTile = getTileNumber(tile, 1);

  // How every question starts: no pick, and no results. The end of a question is getRoundEnd (cast/lineup.js).
  function clearAnswer() {
    setPickedOptionId(null);
    setResults(null);
    setAreResultsShown(false);
  }

  // Show the dilemma at index in list, or the end screen when index is past the end.
  // flushSync draws the new dilemma at once, so its question can take the focus. The end screen has
  // no heading yet: it takes the focus itself when its numbers have loaded.
  // round: the round the tram drives on from, or null.
  function moveTo(list, index, newMessage, round = null) {
    flushSync(() => {
      setTram(getTram());
      setPreviousRound(round);
      setSteps((count) => (round?.pickedSide === "bottom" ? count + 1 : count));
      setIsArriving(round !== null);
      setDilemmas(list);
      setCurrentIndex(index);
      clearAnswer();
      setPointedOptionId(null);
      setIsRewound(false);
      setMessage(newMessage);
    });
    const arrivalMs = round === null ? 0 : getArrivalSeconds(round) * 1000;
    arrivalTime.current = performance.now() + arrivalMs;
    showPageTop();
  }

  // newRide: what ride gets. A message from before the ride goes: screen readers would read it out again after it.
  function changeRide(newRide) {
    setRide(newRide);
    if (newRide) {
      setMessage(null);
    }
  }

  // Waits for the backdrop of the next scene. Returns false when the player has left the page meanwhile.
  async function waitForBackdrop(backdrop) {
    isMovingOn.current = true;
    await waitForPictures([backdrop]);
    isMovingOn.current = false;
    return isPageOpen.current;
  }

  // A new game from the end screen, with another tram. The server has none of the player's answers now.
  async function startOver() {
    if (isMovingOn.current) {
      return;
    }
    const canMoveOn = await waitForBackdrop(loadBackdrop(changeTram(), 0));
    if (!canMoveOn) {
      return;
    }
    setTile(0);
    const openDilemmas = dilemmas.map((item) => ({ ...item, pickedOptionId: null }));
    moveTo(openDilemmas, 0, null);
  }

  // When the tram hits if it sets off at startTime, both as performance.now().
  function getHitTime(startTime) {
    return startTime + getResultsDelay(dilemma.options) * 1000;
  }

  // A vote, from the press on an answer to its results. The tram does not wait for the server: the results
  // come in while it drives.
  async function pickOption(optionId) {
    if (ride) {
      ride.hurry();
      return;
    }
    startDrive(optionId);
    // The list has a pick of this dilemma only after a rewind. The server keeps that vote until the new one comes.
    const saveVote = dilemma.pickedOptionId === null ? sendVote : changeVote;
    let voteResults;
    let readyTime;
    try {
      [voteResults, readyTime] = await Promise.all([saveVote(dilemma.id, optionId), whenReady]);
    } catch (error) {
      handleVoteError(error);
      return;
    }
    // The server keeps the first vote, for example one from another tab.
    const isEarlierVote = voteResults.pickedOptionId !== optionId;
    if (isEarlierVote) {
      restartDrive(voteResults.pickedOptionId);
    } else {
      // After a very early vote, the tram has waited for its pictures.
      hitTime.current = Math.max(hitTime.current, getHitTime(readyTime));
    }
    takeResults(voteResults, isEarlierVote);
    prepareNextRound(voteResults.pickedOptionId);
  }

  // The tram sets off at once, or when it has arrived.
  function startDrive(optionId) {
    hitTime.current = getHitTime(Math.max(performance.now(), arrivalTime.current));
    setPickedOptionId(optionId);
    setIsRewound(false);
    setIsAnswerLate(false);
    setMessage(null);
  }

  // The tram starts again from its wait, on the track of another option, so it never jumps to the other
  // track mid-drive.
  function restartDrive(optionId) {
    hitTime.current = getHitTime(performance.now());
    setPickedOptionId(optionId);
    setDriveCount((count) => count + 1);
    setPreviousRound(null);
    setIsArriving(false);
  }

  // The results show when the tram hits (showResults). A slow answer used up a part of that wait, or all of it.
  function takeResults(voteResults, isEarlierVote) {
    const delaySeconds = Math.max(0, hitTime.current - performance.now()) / 1000;
    setResults({ ...voteResults, isEarlierVote, delaySeconds });
    // The list keeps every pick, as the server sends it after a reload.
    setDilemmas((list) => keepPick(list, dilemma.id, voteResults.pickedOptionId));
  }

  // Loads what comes after this round. After a derail, the game has another tram at once.
  function prepareNextRound(votedOptionId) {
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
      preloadTram(nextTram);
      nextBackdrop.current = loadBackdrop(nextTram, nextTile, crashedTram);
    }
  }

  function handleVoteError(error) {
    // The player is on another page now, which keeps its focus and its scroll.
    if (!isPageOpen.current) {
      return;
    }
    // 404: the admin deleted this dilemma while the player was on it. Every vote on it would
    // fail, so drop it and go on to the next one.
    if (error.status === 404) {
      const remaining = dilemmas.filter((item) => item.id !== dilemma.id);
      moveTo(remaining, findUnansweredIndex(remaining, currentIndex), REMOVED_DILEMMA_MESSAGE);
      return;
    }
    setPickedOptionId(null);
    setMessage({ tone: "error", text: getVoteErrorMessage(error) });
  }

  // Runs the same question back, for a wrong press. The results hide, and the scene plays the drive backwards.
  function rewind() {
    if (isMovingOn.current) {
      return;
    }
    // After a derail the game had another tram already. The one in the scene gets whole again.
    keepTram(tram);
    nextBackdrop.current = null;
    setAreResultsShown(false);
    setIsRewound(true);
    showPageTop();
  }

  // The scene is back at the moment before the vote.
  function openQuestion() {
    clearAnswer();
    announce(REWOUND_TEXT);
  }

  async function goToNextDilemma() {
    if (isMovingOn.current) {
      return;
    }
    const canMoveOn = await waitForBackdrop(nextBackdrop.current);
    nextBackdrop.current = null;
    if (!canMoveOn) {
      return;
    }
    setTile(nextTile);
    const round = {
      stakes: getStakes(dilemma.options),
      pickedSide: getSide(dilemma.options, pickedOptionId),
      tram,
    };
    moveTo(dilemmas, nextIndex, null, round);
  }

  const hasPicked = pickedOptionId !== null;
  const isRewinding = isRewound && hasPicked;
  // The tram has arrived, and every picture is there.
  const canSceneMove = isReady && !isArriving;
  const canChangeTram = canDollsReact && !isArriving && !hasPicked;
  const pickedSide = getSide(dilemma.options, pickedOptionId);
  // Before the vote, the dolls on the track of the pointed option get scared.
  const atRiskSide =
    canDollsReact && !isArriving && !hasPicked ? getSide(dilemma.options, pointedOptionId) : null;
  // After an early vote, those of the picked one stay in fear until the pictures of the hit are there.
  const waitingSide = canDollsReact && !isArriving && !isReady ? pickedSide : null;

  return (
    // The scene takes the height that is left over, so the whole game fits on one screen. Every
    // other part has a fixed height, so the scene keeps its size: at the vote and on every dilemma.
    // Height that the scene cannot use is shared above and below the whole game.
    // On an upright phone the question is over the scene, on the sky, and the scene has the room down to the
    // answers. So the people are as big as the width of the phone lets them be.
    // On a short wide screen (a phone on its side) the scene is on the left and the choices on
    // the right, so both are in view. The two column boxes are "contents" in the other layouts:
    // their children are then laid out as if the boxes were not there.
    // --results-delay: the result bars in index.css wait for the tram.
    <section
      className="relative flex flex-1 flex-col justify-center gap-2 max-sm:-mb-3 sm:gap-4 sm:short:gap-2 short-wide:flex-row short-wide:gap-5"
      style={{ "--results-delay": `${results?.delaySeconds ?? 0}s` }}
    >
      <div className="contents short-wide:flex short-wide:flex-1 short-wide:flex-col short-wide:gap-2">
        <p className="relative z-1 text-center text-sm font-semibold text-muted max-sm:-order-2">
          Dilemma {currentIndex + 1} of {dilemmas.length}
        </p>

        <div className={`${sceneBox} ${skyRoom.behindQuestion} short-wide:mx-0`}>
          {/* key: a new dilemma, or a new drive, gets a new scene, so the tram starts from its
            wait again. */}
          <PicturesToLoad value={picturesToLoad}>
            <PaintedScene
              key={`${dilemma.id}-${driveCount}`}
              pickedSide={canSceneMove ? pickedSide : null}
              isRewound={isRewound}
              onRewound={openQuestion}
              waitingSide={waitingSide}
              stakes={getStakes(dilemma.options)}
              tram={tram}
              onTramChange={canChangeTram ? setTram : null}
              onRide={changeRide}
              atRiskSide={atRiskSide}
              tile={tile}
              steps={steps}
              arrivingFrom={previousRound}
              act={getAct(dilemma.key)}
            />
          </PicturesToLoad>
        </div>
      </div>

      <div className="contents short-wide:flex short-wide:w-[52%] short-wide:shrink-0 short-wide:flex-col short-wide:justify-center short-wide:gap-2">
        <Question text={dilemma.text} isReplaced={areResultsShown} ref={questionRef} />

        <AnswerCards
          options={dilemma.options}
          pickedOptionId={pickedOptionId}
          results={results}
          isRewinding={isRewinding}
          canPreload={picturesToLoad !== "shown"}
          waitTextId={ride ? RIDE_TEXT_ID : null}
          onPick={pickOption}
          onPointAt={setPointedOptionId}
        />

        {/* A fixed room for the longest result, so nothing on the page changes size at the vote. On an upright
          phone it holds only the button: the words are in the place of the question (VoteResults.jsx). */}
        <div className="flex h-15 shrink-0 flex-col items-center justify-start gap-2 text-center sm:h-30 short:gap-1.5 sm:short:h-34 short-wide:h-32">
          {message && <Notice tone={message.tone}>{message.text}</Notice>}

          {ride && (
            <p id={RIDE_TEXT_ID} className="text-balance text-muted">
              {ride.hasRider ? RIDE_TEXT : TRAM_CHANGE_TEXT}
            </p>
          )}
          {!hasPicked && !message && !ride && <p className="text-muted">Pick a track.</p>}
          {isSaving && isAnswerLate && <p className="text-muted">{SAVING_TEXT}</p>}

          {results && (
            <VoteResults
              texts={describeResults(results, dilemma, dilemmas)}
              isShown={areResultsShown}
              isLastDilemma={isLastDilemma}
              nextButtonRef={nextButtonRef}
              onRewind={rewind}
              onNext={goToNextDilemma}
            />
          )}
        </div>
      </div>
    </section>
  );
}
