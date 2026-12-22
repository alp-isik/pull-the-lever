import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { getDilemmas, sendVote } from "../api.js";
import { announce } from "../browser/announce.js";
import { passFocusToHeading, showPageTop } from "../browser/pageStart.js";
import usePageTitle from "../browser/usePageTitle.js";
import LoadError from "../components/LoadError.jsx";
import Notice from "../components/Notice.jsx";
import { getHits } from "../components/photo/hits.js";
import { getPhotoPictures } from "../components/photo/photoLayout.js";
import OptionCard from "../components/play/OptionCard.jsx";
import Question from "../components/play/Question.jsx";
import {
  findOptionOnSide,
  getResultsDelay,
  getSide,
  getStakes,
  LEVER_ICONS,
  SIDE_LABELS,
  SIDES,
} from "../components/play/sides.js";
import SummaryScreen from "../components/play/SummaryScreen.jsx";
import usePictureOrder from "../components/play/usePictureOrder.js";
import VoteResults from "../components/play/VoteResults.jsx";
import {
  describeResults,
  findOptionResult,
  getVoteErrorMessage,
} from "../components/play/voteTexts.js";
import { saveLastDilemma } from "../components/report/lastDilemma.js";
import { getAct } from "../components/scene/cast/acts.js";
import { isDerailed } from "../components/scene/cast/lineup.js";
import { getTileNumber } from "../components/scene/land/backdrops.js";
import { getArrivalSeconds } from "../components/scene/motion/drive.js";
import PaintedScene from "../components/scene/PaintedScene.jsx";
import {
  getSprite,
  loadBackdrop,
  PicturesToLoad,
  preloadPictures,
  preloadScene,
  preloadTram,
  waitForPictures,
} from "../components/scene/pictures/sprites.js";
import { getTramChangeSeconds } from "../components/scene/tram/tramChange.js";
import { changeTram, getTram } from "../components/scene/tram/trams.js";
import { startMusic, stopMusic } from "../sounds.js";
import { sceneBox } from "../styles/classes.js";

const REMOVED_DILEMMA_MESSAGE = {
  tone: "info",
  text: "That dilemma was removed. Here is the next one.",
};

const SAVING_TEXT = "Saving your vote…";
// The text above waits at least this long, so it does not flash when there is no drive to wait for.
const SHORTEST_SAVING_WAIT_MS = 500;

// Find the first dilemma at or after startIndex that the player has not answered.
// Then a page reload does not restart the game, and the player never sees a dilemma twice.
// Return dilemmas.length when every dilemma from startIndex on is answered.
function findUnansweredIndex(dilemmas, startIndex) {
  for (let index = startIndex; index < dilemmas.length; index += 1) {
    if (dilemmas[index].pickedOptionId === null) {
      return index;
    }
  }
  return dilemmas.length;
}

// The group photo of the end screen, ready when the player gets there. dilemmas: with all picks but the
// last one, which is picked.
function preloadPhoto(dilemmas, lastDilemma, lastOptionId) {
  const picks = dilemmas.flatMap(({ id, key, options, pickedOptionId }) => {
    const pickedId = id === lastDilemma.id ? lastOptionId : pickedOptionId;
    const option = options.find((item) => item.id === pickedId);
    return option ? [{ ...option, key, pickedPosition: option.position }] : [];
  });
  const mode = document.documentElement.dataset.theme === "dark" ? "night" : "day";
  preloadPictures(getPhotoPictures(getHits(picks), mode));
}

export default function PlayPage() {
  // The tram in the scene. A click on it changes it. After a derail, the game has another one at once, and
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
  // Goes up when the tram must start its drive again (see pickOption).
  const [driveCount, setDriveCount] = useState(0);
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
  // When the tram is at this dilemma's tile, and when it hits after the vote, as performance.now().
  const arrivalTime = useRef(0);
  const hitTime = useRef(0);
  // After a click on the tram, a promise of the time when the new one is there. null before that.
  const whenNewTramIsThere = useRef(null);
  // The backdrop that the next tram drives into after a derail, as a promise, or null. And if the game
  // waits for it now, so a second click on "Next dilemma" does nothing.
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
      setPickedOptionId(null);
      setPointedOptionId(null);
      setResults(null);
      setAreResultsShown(false);
      setMessage(newMessage);
    });
    const arrivalMs = round === null ? 0 : getArrivalSeconds(round) * 1000;
    arrivalTime.current = performance.now() + arrivalMs;
    whenNewTramIsThere.current = null;
    showPageTop();
  }

  // The player has clicked the tram, and it backs out now. An answer waits for the new one.
  function waitForNewTram(whenThere) {
    arrivalTime.current = performance.now() + getTramChangeSeconds() * 1000;
    whenNewTramIsThere.current = whenThere;
  }

  // A new game from the end screen, with another tram. The server has none of the player's answers now.
  async function startOver() {
    await waitForPictures([loadBackdrop(changeTram(), 0)]);
    if (!isPageOpen.current) {
      return;
    }
    setTile(0);
    const openDilemmas = dilemmas.map((item) => ({ ...item, pickedOptionId: null }));
    moveTo(openDilemmas, 0, null);
  }

  async function pickOption(optionId) {
    // Start the tram at once, or when it has arrived. The results come in while it drives.
    const resultsDelayMs = getResultsDelay(dilemma.options) * 1000;
    hitTime.current = Math.max(performance.now(), arrivalTime.current) + resultsDelayMs;
    setPickedOptionId(optionId);
    setIsAnswerLate(false);
    setMessage(null);
    try {
      const [voteResults, readyTime, newTramTime] = await Promise.all([
        sendVote(dilemma.id, optionId),
        whenReady,
        whenNewTramIsThere.current,
      ]);
      // After a very early vote, the tram has waited for its pictures, or for the new one to come.
      const startTime = Math.max(readyTime, newTramTime ?? 0);
      hitTime.current = Math.max(hitTime.current, startTime + resultsDelayMs);
      // The server keeps the first vote, for example one from another tab. The tram then
      // starts again on the track of that vote, so it never jumps to the other track mid-drive,
      // and the results get a note.
      const isEarlierVote = voteResults.pickedOptionId !== optionId;
      if (isEarlierVote) {
        setDriveCount((count) => count + 1);
        setPreviousRound(null);
        setIsArriving(false);
        hitTime.current = performance.now() + resultsDelayMs;
      }
      setPickedOptionId(voteResults.pickedOptionId);
      // The list keeps every pick, as the server sends it after a reload.
      setDilemmas((list) =>
        list.map((item) =>
          item.id === dilemma.id ? { ...item, pickedOptionId: voteResults.pickedOptionId } : item,
        ),
      );
      // A slow answer used up a part of the wait, or all of it.
      const delaySeconds = Math.max(0, hitTime.current - performance.now()) / 1000;
      setResults({ ...voteResults, isEarlierVote, delaySeconds });
      if (isLastDilemma) {
        preloadPhoto(dilemmas, dilemma, voteResults.pickedOptionId);
      }
      const { options } = dilemma;
      if (isDerailed(getStakes(options), getSide(options, voteResults.pickedOptionId))) {
        // Not the tram of the render with the click: it can have changed while the answer waited.
        const crashedTram = getTram();
        const nextTram = changeTram();
        if (!isLastDilemma) {
          preloadTram(nextTram);
          nextBackdrop.current = loadBackdrop(nextTram, nextTile, crashedTram);
        }
      }
    } catch (error) {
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
  }

  async function goToNextDilemma() {
    if (isMovingOn.current) {
      return;
    }
    isMovingOn.current = true;
    await waitForPictures([nextBackdrop.current]);
    isMovingOn.current = false;
    nextBackdrop.current = null;
    if (!isPageOpen.current) {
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
  // The tram has arrived, and every picture is there.
  const canSceneMove = isReady && !isArriving;
  const canChangeTram = canDollsReact && !isArriving && !hasPicked;
  // Before the vote, the dolls on the track of the pointed option get scared.
  const atRiskSide =
    canDollsReact && !isArriving && !hasPicked ? getSide(dilemma.options, pointedOptionId) : null;

  return (
    // The scene takes the height that is left over, so the whole game fits on one screen. Every
    // other part has a fixed height, so the scene keeps its size: at the vote and on every dilemma.
    // Height that the scene cannot use is shared above and below the whole game.
    // On a short wide screen (a phone on its side) the scene is on the left and the choices on
    // the right, so both are in view. The two column boxes are "contents" in the other layouts:
    // their children are then laid out as if the boxes were not there.
    // --results-delay: the result bars in index.css wait for the tram.
    <section
      className="flex flex-1 flex-col justify-center gap-3 sm:gap-4 short:gap-2 short-wide:flex-row short-wide:gap-5"
      style={{ "--results-delay": `${results?.delaySeconds ?? 0}s` }}
    >
      <div className="contents short-wide:flex short-wide:flex-1 short-wide:flex-col short-wide:gap-2">
        <p className="text-center text-sm font-semibold text-muted">
          Dilemma {currentIndex + 1} of {dilemmas.length}
        </p>

        <div className={`${sceneBox} short-wide:mx-0`}>
          {/* key: a new dilemma, or a new drive, gets a new scene, so the tram starts from its
            wait again. */}
          <PicturesToLoad value={picturesToLoad}>
            <PaintedScene
              key={`${dilemma.id}-${driveCount}`}
              pickedSide={canSceneMove ? getSide(dilemma.options, pickedOptionId) : null}
              stakes={getStakes(dilemma.options)}
              tram={tram}
              onTramChange={canChangeTram ? setTram : null}
              onTramChangeStart={waitForNewTram}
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
        <Question text={dilemma.text} ref={questionRef} />

        <div
          className={`${picturesToLoad === "shown" ? "" : "toy-after-vote"} grid grid-cols-2 gap-3 max-[19rem]:grid-cols-1 sm:gap-6`}
        >
          {SIDES.map((side) => {
            const option = findOptionOnSide(dilemma.options, side);
            return (
              <OptionCard
                key={option.id}
                label={SIDE_LABELS[side]}
                iconSrc={getSprite(LEVER_ICONS[side]).href}
                option={option}
                isPicked={option.id === pickedOptionId}
                isLocked={hasPicked}
                result={findOptionResult(results, option.id)}
                totalVotes={results?.totalVotes}
                onPick={pickOption}
                onPointAt={setPointedOptionId}
              />
            );
          })}
        </div>

        {/* A fixed room for the longest result, so nothing on the page changes size at the vote.
          On a phone, 2 rows of result or the rare note about an earlier vote can run into the page
          padding below. */}
        <div className="flex h-40 shrink-0 flex-col items-center justify-start gap-2 text-center sm:h-30 short:h-34 short:gap-1.5 short-wide:h-32">
          {message && <Notice tone={message.tone}>{message.text}</Notice>}

          {!hasPicked && !message && <p className="text-muted">Pick a track.</p>}
          {isSaving && isAnswerLate && <p className="text-muted">{SAVING_TEXT}</p>}

          {results && (
            <VoteResults
              texts={describeResults(results, dilemma, dilemmas)}
              isShown={areResultsShown}
              isLastDilemma={isLastDilemma}
              nextButtonRef={nextButtonRef}
              onNext={goToNextDilemma}
            />
          )}
        </div>
      </div>
    </section>
  );
}
