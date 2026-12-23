import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { pageTexts } from "../../../shared/pageTexts.js";
import { changeVote, getDilemmas, sendVote } from "../api.js";
import { announce } from "../browser/announce.js";
import { passFocusToHeading, showPageTop } from "../browser/pageStart.js";
import useIsLate from "../browser/useIsLate.js";
import usePageTitle from "../browser/usePageTitle.js";
import { describeGameAgainstFriend } from "../components/friend/gameAgainstFriend.js";
import LoadError from "../components/LoadError.jsx";
import Notice from "../components/Notice.jsx";
import preloadPhoto from "../components/photo/preloadPhoto.js";
import AnswerCards from "../components/play/AnswerCards.jsx";
import DilemmaLine from "../components/play/DilemmaLine.jsx";
import { countUnanswered, findUnansweredIndex, keepPick } from "../components/play/dilemmaList.js";
import Question from "../components/play/Question.jsx";
import { getResultsDelay, getSide, getStakes } from "../components/play/sides.js";
import SkipToEnd from "../components/play/SkipToEnd.jsx";
import SummaryScreen from "../components/play/SummaryScreen.jsx";
import usePictureOrder from "../components/play/usePictureOrder.js";
import VoteResults from "../components/play/VoteResults.jsx";
import { describeResults, getVoteErrorMessage } from "../components/play/voteTexts.js";
import { saveLastDilemma } from "../components/report/lastDilemma.js";
import { getAct } from "../components/scene/cast/acts.js";
import { isDerailed } from "../components/scene/cast/lineup.js";
import { getTileNumber } from "../components/scene/land/backdrops.js";
import PaintedScene from "../components/scene/PaintedScene.jsx";
import { PICTURES_TEXT } from "../components/scene/pictures/useSlowPictures.js";
import {
  loadBackdrop,
  preloadScene,
  preloadTram,
  waitForPictures,
} from "../components/scene/pictures/loading.js";
import { PicturesToLoad } from "../components/scene/pictures/sprites.js";
import useBoarding from "../components/scene/ride/useBoarding.js";
import { changeTram, getTram, keepTram } from "../components/scene/tram/trams.js";
import { startMusic, stopMusic } from "../sounds.js";
import { quietButton, sceneBox, skyRoom } from "../styles/classes.js";

const REMOVED_DILEMMA_MESSAGE = {
  tone: "info",
  text: "That dilemma was removed. Here's the next one.",
};

const SAVING_TEXT = "Saving your vote…";
const REWOUND_TEXT = "The dilemma is open again. Pick a track.";
// While the player is away with the trolley, and in a question where he stays on the track (ride/).
const RIDE_TEXT_ID = "ride-text";

function describeRide({ hasRider, place }) {
  return hasRider
    ? `Off to ${place}. Pick when you're back.`
    : `The trolley from ${place} is on its way. Pick when it's here.`;
}

// SAVING_TEXT waits this long after the hit, so it does not flash.
const SAVING_WAIT_MS = 500;
// The second click of a double click on "Play it again" can land on an answer.
const DOUBLE_CLICK_MS = 400;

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
  // True from the moment the tram hits. The results show then, also those on the cards. Until then the words are
  // invisible: they take their room, so the scene does not shrink at the hit, but the Next button can not get
  // the focus, so a fast Enter does not skip the results.
  const [hasHit, setHasHit] = useState(false);
  // True when the tram has hit a while ago, and the server has not answered yet.
  const [isAnswerLate, setIsAnswerLate] = useState(false);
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
  // The round before, as { stakes, pickedSide, tram, isRiding }, when the tram drives on from it to this
  // dilemma's tile. null after a jump, such as a removed dilemma.
  const [previousRound, setPreviousRound] = useState(null);
  // True until the tram and the player are at this dilemma's tile. An answer counts at once, but the tram takes it only
  // when they are there, so a fast click can not skip the drive. It makes them hurry (useArrival.js).
  const [isArriving, setIsArriving] = useState(false);
  // While the player rides away and back (RideButton.jsx): { hasRider, place, hurry } (useTramChange.js), or
  // null. No answer counts then, because nobody is at the lever.
  const [ride, setRide] = useState(null);
  // Why the scene is not whole yet, or null.
  const [waitText, setWaitText] = useState(null);
  // The backdrop that the next tram drives into after a derail, as a promise, or null. And if the game
  // waits for a backdrop now, so a second click on "Next dilemma" or "Play again" does nothing.
  const nextBackdrop = useRef(null);
  const isMovingOn = useRef(false);
  const isPageOpen = useRef(false);
  // When the player came here from the end screen.
  const replayTime = useRef(-DOUBLE_CLICK_MS);
  // The IDs of the dilemmas with a vote that failed.
  const failedDilemmaIds = useRef(new Set());
  const questionRef = useRef(null);
  const nextButtonRef = useRef(null);

  const isFinished = dilemmas !== null && dilemmas.length > 0 && currentIndex >= dilemmas.length;
  usePageTitle(isFinished ? "Your verdict" : pageTexts.play.title);

  function loadDilemmas() {
    return getDilemmas()
      .then((list) => {
        setLoadError(null);
        setDilemmas(list);
        setCurrentIndex(findUnansweredIndex(list));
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
  const { picturesToLoad, canDollsReact, isReady, askAgain } = usePictureOrder(isLoaded, isInUse);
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
  const openDilemma = dilemmas?.[currentIndex] ?? null;
  const shownDilemmaId = openDilemma?.id;
  useEffect(() => {
    if (shownDilemmaId !== undefined) {
      saveLastDilemma({ id: shownDilemmaId, number: currentIndex + 1 });
    }
  }, [shownDilemmaId, currentIndex]);

  // The tram takes the answer when it has arrived, and every picture is there.
  const canSceneMove = isReady && !isArriving;
  const hasPicked = pickedOptionId !== null;
  const isDriving = canSceneMove && hasPicked && !isRewound;
  const pickedSide = openDilemma && getSide(openDilemma.options, pickedOptionId);
  // The side of the drive in the scene, also while it runs back.
  const drivenSide = canSceneMove ? pickedSide : null;
  const nextIndex = isLoaded ? findUnansweredIndex(dilemmas, currentIndex) : 0;
  const nextDilemma = dilemmas?.[nextIndex] ?? null;
  const isBoarding = useBoarding({
    pickedSide: drivenSide,
    stakes: openDilemma && getStakes(openDilemma.options),
    nextStakes: nextDilemma && getStakes(nextDilemma.options),
  });
  // The tram stands still after a press on an answer.
  const isTramLate = useIsLate(hasPicked && !isReady);
  useEffect(() => {
    if (isTramLate) {
      announce(PICTURES_TEXT);
    }
  }, [isTramLate]);
  // A timer, not the end of an animation, so a missing one can never keep the player from going on.
  const waitForHit = useEffectEvent(() => {
    const { options } = dilemmas[currentIndex];
    return setTimeout(() => setHasHit(true), getResultsDelay(options, isBoarding) * 1000);
  });
  useEffect(() => {
    if (!isDriving) {
      return;
    }
    const timer = waitForHit();
    return () => clearTimeout(timer);
  }, [isDriving, driveCount]);

  // When the results show, the Next button gets the focus, and screen readers read the result out (see announce.js).
  const areResultsShown = hasHit && results !== null;
  const readResults = useEffectEvent(() => {
    nextButtonRef.current.focus();
    const texts = describeResults(results, dilemmas[currentIndex], dilemmas);
    const { sentence, details, comparison, credit } = texts;
    announce([sentence, details, comparison, credit].filter((text) => text !== null).join(" "));
  });
  useEffect(() => {
    if (areResultsShown) {
      readResults();
    }
  }, [areResultsShown]);

  const isSaving = hasPicked && results === null;
  const mustWaitForAnswer = isSaving && hasHit;
  useEffect(() => {
    if (!mustWaitForAnswer) {
      return;
    }
    const timer = setTimeout(() => {
      setIsAnswerLate(true);
      announce(SAVING_TEXT);
    }, SAVING_WAIT_MS);
    return () => clearTimeout(timer);
  }, [mustWaitForAnswer]);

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
    return <SummaryScreen onStartOver={startOver} onReplay={replay} />;
  }

  const dilemma = dilemmas[currentIndex];
  const isLastDilemma = nextIndex === dilemmas.length;
  const nextTile = getTileNumber(tile, 1);
  // It counts down when the results show.
  const openOthers = countUnanswered(dilemmas.filter((item) => item !== dilemma));
  const friendGame = describeGameAgainstFriend(dilemmas, openOthers + (areResultsShown ? 0 : 1));

  // How every question starts: no pick, and no results. The end of a question is getRoundEnd (cast/lineup.js).
  function clearAnswer() {
    setPickedOptionId(null);
    setResults(null);
    setHasHit(false);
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
    showPageTop();
  }

  // newRide: what ride gets. A message from before the ride goes: screen readers would read it out again after it.
  function changeRide(newRide) {
    setRide(newRide);
    if (newRide) {
      setMessage(null);
    }
  }

  // Opens another question, or the end screen, with no drive on the way: from an arrow over the question, or from the end
  // screen. An answered one is open again there, and its vote stays until a new pick, as after a rewind.
  function jumpTo(index, list = dilemmas) {
    if (isMovingOn.current) {
      return;
    }
    // After a derail the game had another tram already. The player is not there to see it come.
    keepTram(tram);
    nextBackdrop.current = null;
    moveTo(list, index, null);
  }

  // From the end screen, where no scene is open, so its pictures load first.
  async function replay(dilemmaId) {
    if (isMovingOn.current) {
      return;
    }
    const canMoveOn = await waitForBackdrop(loadBackdrop(tram, tile));
    if (canMoveOn) {
      jumpTo(dilemmas.findIndex((item) => item.id === dilemmaId));
      replayTime.current = performance.now();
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

  // A vote, from the press on an answer to its results. The tram does not wait for the server: the results
  // come in while it drives.
  async function pickOption(optionId) {
    if (ride) {
      ride.hurry();
      return;
    }
    if (performance.now() - replayTime.current < DOUBLE_CLICK_MS) {
      return;
    }
    startDrive(optionId);
    // The list has a pick of this dilemma when the player came back to it. The server keeps that vote until the new one comes.
    // It can also have a vote that failed here, when only its answer got lost. The page asked again, so this one counts.
    const isAskedAgain =
      dilemma.pickedOptionId !== null || failedDilemmaIds.current.has(dilemma.id);
    const saveVote = isAskedAgain ? changeVote : sendVote;
    let voteResults;
    try {
      voteResults = await saveVote(dilemma.id, optionId);
    } catch (error) {
      failedDilemmaIds.current.add(dilemma.id);
      handleVoteError(error);
      return;
    }
    // The server keeps the first vote, for example one from another tab.
    const isEarlierVote = voteResults.pickedOptionId !== optionId;
    if (isEarlierVote) {
      restartDrive(voteResults.pickedOptionId);
    }
    takeResults(voteResults, isEarlierVote);
    prepareNextRound(voteResults.pickedOptionId);
  }

  // The tram sets off at once, or when it has arrived and the pictures that failed had one more try.
  function startDrive(optionId) {
    askAgain();
    setPickedOptionId(optionId);
    setIsRewound(false);
    setIsAnswerLate(false);
    setMessage(null);
  }

  // The tram starts again from its wait, on the track of another option, so it never jumps to the other
  // track mid-drive.
  function restartDrive(optionId) {
    setPickedOptionId(optionId);
    setHasHit(false);
    setDriveCount((count) => count + 1);
    setPreviousRound(null);
    setIsArriving(false);
  }

  function takeResults(voteResults, isEarlierVote) {
    setResults({ ...voteResults, isEarlierVote });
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
      moveTo(remaining, findUnansweredIndex(remaining), REMOVED_DILEMMA_MESSAGE);
      return;
    }
    clearAnswer();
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
    setHasHit(false);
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
      isRiding: isBoarding,
    };
    moveTo(dilemmas, nextIndex, null, round);
  }

  const isRewinding = isRewound && hasPicked;
  const isOpenAgain = !hasPicked && dilemma.pickedOptionId !== null;
  const isEveryOneAnswered = countUnanswered(dilemmas) === 0;
  const isJumpLocked = isArriving || ride !== null || (hasPicked && !areResultsShown);
  const canChangeTram = canDollsReact && !isArriving && !hasPicked;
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
    <section className="relative flex flex-1 flex-col justify-center gap-2 max-sm:-mb-3 sm:gap-4 sm:short:gap-2 short-wide:flex-row short-wide:gap-5">
      <div className="contents short-wide:flex short-wide:flex-1 short-wide:flex-col short-wide:gap-2">
        <DilemmaLine
          number={currentIndex + 1}
          total={dilemmas.length}
          friendGame={friendGame}
          onBack={currentIndex > 0 ? () => jumpTo(currentIndex - 1) : null}
          onForward={
            isOpenAgain && currentIndex + 1 < dilemmas.length
              ? () => jumpTo(currentIndex + 1)
              : null
          }
          isLocked={isJumpLocked}
        />

        <div className={`${sceneBox} ${skyRoom.behindQuestion} short-wide:mx-0`}>
          {/* key: a new dilemma, or a new drive, gets a new scene, so the tram starts from its
            wait again. */}
          <PicturesToLoad value={picturesToLoad}>
            <PaintedScene
              key={`${dilemma.id}-${driveCount}`}
              pickedSide={drivenSide}
              isBoarding={isBoarding}
              isRewound={isRewound}
              onRewound={openQuestion}
              waitingSide={waitingSide}
              stakes={getStakes(dilemma.options)}
              tram={tram}
              onTramChange={canChangeTram ? setTram : null}
              onRide={changeRide}
              onWait={setWaitText}
              atRiskSide={atRiskSide}
              tile={tile}
              steps={steps}
              arrivingFrom={previousRound}
              onArrived={() => setIsArriving(false)}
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
          lastPickId={isOpenAgain ? dilemma.pickedOptionId : null}
          results={areResultsShown || isRewinding ? results : null}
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
              {describeRide(ride)}
            </p>
          )}
          {!hasPicked && !message && !ride && (
            <p className="text-muted">{waitText ?? "Pick a track."}</p>
          )}
          {isOpenAgain && isEveryOneAnswered && !ride && (
            <button
              type="button"
              className={quietButton}
              aria-disabled={isJumpLocked}
              onClick={isJumpLocked ? undefined : () => jumpTo(dilemmas.length)}
            >
              Back to your verdict
            </button>
          )}
          {isTramLate && <p className="text-muted">{PICTURES_TEXT}</p>}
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
      {import.meta.env.DEV && !isJumpLocked && (
        <SkipToEnd dilemmas={dilemmas} onEnd={(list) => jumpTo(list.length, list)} />
      )}
    </section>
  );
}
