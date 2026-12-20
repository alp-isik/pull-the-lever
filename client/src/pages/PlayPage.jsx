import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { getDilemmas, sendVote } from "../api.js";
import { announce } from "../browser/announce.js";
import { ArrowRightIcon } from "../components/icons.jsx";
import LoadError from "../components/LoadError.jsx";
import Notice from "../components/Notice.jsx";
import OptionCard from "../components/play/OptionCard.jsx";
import Question from "../components/play/Question.jsx";
import SummaryScreen from "../components/play/SummaryScreen.jsx";
import { getArrivalSeconds, isDerailed } from "../components/scene/drive.js";
import PaintedScene, { TILE_COUNT } from "../components/scene/PaintedScene.jsx";
import { getSprite, preloadScene, preloadTram } from "../components/scene/sprites.js";
import { getResultsDelaySeconds } from "../components/scene/timing.js";
import { changeTram, getTram } from "../components/scene/trams.js";
import { primaryButton, sceneBox } from "../components/styles.js";
import { formatPercentAtStart, formatSmallPercent } from "../components/play/percent.js";
import { saveLastDilemma } from "../components/report/lastDilemma.js";
import { startMusic, stopMusic } from "../sounds.js";
import { passFocusToHeading, showPageTop } from "../browser/pageStart.js";
import usePageTitle from "../browser/usePageTitle.js";
import { compareWithStart } from "../components/play/verdict.js";

// An option's position says its track: 0 is the top track, 1 the bottom track.
// The top track is the main one: it goes straight on, where the tram goes if nobody acts.
const SIDES = ["top", "bottom"];
const SIDE_LABELS = { top: "Main", bottom: "Side" };
// Each answer card shows the lever in the position of its answer.
const LEVER_ICONS = { top: "lever/leave", bottom: "lever/pull" };

const REMOVED_DILEMMA_MESSAGE = {
  tone: "info",
  text: "That dilemma was removed. Here is the next one.",
};

const SAVING_TEXT = "Saving your vote…";
// The text above waits at least this long, so it does not flash when there is no drive to wait for.
const SHORTEST_SAVING_WAIT_MS = 500;

const EARLIER_VOTE_NOTE = "You answered this one before, so your first pick counts.";

function findOptionOnSide(options, side) {
  return options.find((option) => SIDES[option.position] === side);
}

function toStake(option) {
  return { label: option.trackLabel, people: option.peopleOnTrack };
}

// What stands on each track, in the shape PaintedScene uses.
function getStakes(options) {
  return {
    top: toStake(findOptionOnSide(options, "top")),
    bottom: toStake(findOptionOnSide(options, "bottom")),
  };
}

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

// The track of an option: "top", "bottom", or null when no option is given.
function getSide(options, optionId) {
  const option = options.find((option) => option.id === optionId);
  if (!option) {
    return null;
  }
  return SIDES[option.position];
}

// After a failed vote the cards unlock again, so the next step is to pick again.
// A 4xx message from the server already says what to do, for example to wait a minute.
function getVoteErrorMessage(error) {
  if (!error.status) {
    return "Could not reach the server. Check your connection, then pick a track again.";
  }
  if (error.status < 500) {
    return error.message;
  }
  return "Your vote was not saved. Pick a track to try again.";
}

// The server sorts the pick into a category, so this page and the end screen always agree.
// pickedResult: the vote result of the player's pick. Only a hot take can round to 0%, and only
// a mainstream pick to 100% while another option has votes.
function describeAgreement(category, pickedResult, totalVotes) {
  const agreePercent = formatPercentAtStart(pickedResult.percent, pickedResult.votes, totalVotes);
  if (totalVotes <= 1) {
    return "You are the first to answer this one.";
  }
  if (category === "notEnoughData") {
    return `${agreePercent} agree with you so far. Too few votes to call it yet.`;
  }
  if (category === "mainstream") {
    return `${agreePercent} of people agree with you.`;
  }
  if (category === "hotTake") {
    const smallPercent = formatSmallPercent(pickedResult.percent, pickedResult.votes);
    return `${smallPercent} of people agree with you. Hot take.`;
  }
  return `${agreePercent} agree with you. People are split on this one.`;
}

// How long the results wait for the first hit, in seconds. It depends on what stands on the tracks.
function getResultsDelay(options) {
  return getResultsDelaySeconds(getStakes(options));
}

// The vote result of one option, or null before the vote.
function findOptionResult(results, optionId) {
  if (!results) {
    return null;
  }
  return results.options.find((option) => option.id === optionId);
}

// The result of a vote in words: how many agree with the kept pick, and below it the number of
// votes, with a note when the server kept an earlier vote. Then two parts that are often null: if
// the answer is the same as at the start, and who thought of the dilemma.
function describeResults(results, dilemma, dilemmas) {
  const pickedResult = findOptionResult(results, results.pickedOptionId);
  const votes = results.totalVotes === 1 ? "vote" : "votes";
  let details = `${results.totalVotes} ${votes} so far.`;
  if (results.isEarlierVote) {
    details = `${details} ${EARLIER_VOTE_NOTE}`;
  }
  return {
    sentence: describeAgreement(results.category, pickedResult, results.totalVotes),
    details,
    comparison: compareWithStart(dilemmas, dilemma.id),
    credit: dilemma.credit,
  };
}

export default function PlayPage() {
  // The tram in the scene. After a derail, the game has another one at once, and it shows when the
  // player moves on (moveTo).
  const [tram, setTram] = useState(getTram);
  // The scene's images start to load while the dilemmas load.
  preloadScene(tram);
  const [dilemmas, setDilemmas] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pickedOptionId, setPickedOptionId] = useState(null);
  // The option under the mouse, the finger or the keyboard focus, before the vote.
  const [pointedOptionId, setPointedOptionId] = useState(null);
  const [results, setResults] = useState(null);
  // True when the trolley has hit, and the server has not answered yet.
  const [isAnswerLate, setIsAnswerLate] = useState(false);
  // The results show when the trolley hits (see the effect below). Until then they are invisible:
  // they take their room, so the scene does not shrink at the hit, but the Next button can not get
  // the focus, so a fast Enter does not skip the results.
  const [areResultsShown, setAreResultsShown] = useState(false);
  const [loadError, setLoadError] = useState(null);
  // A short message under the answers, as { tone, text }: a failed vote ("error"), or a note
  // ("info"), for example that the admin removed a dilemma. null when there is none.
  const [message, setMessage] = useState(null);
  // Goes up when the trolley must start its drive again (see pickOption).
  const [driveCount, setDriveCount] = useState(0);
  // The panorama tile of this dilemma's scene. Each "Next dilemma" goes on to the next tile.
  const [tile, setTile] = useState(0);
  // The round before, as { stakes, pickedSide, tram }, while the tram drives on from it to this
  // dilemma's tile. null after a jump, such as a removed dilemma.
  const [previousRound, setPreviousRound] = useState(null);
  // True while the tram drives on to this dilemma's tile. An answer counts at once, but the tram
  // takes it only when it is there, so a fast click can not skip the drive.
  const [isArriving, setIsArriving] = useState(false);
  // When the tram is at this dilemma's tile, and when it hits after the vote, as performance.now().
  const arrivalTime = useRef(0);
  const hitTime = useRef(0);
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
  useEffect(() => {
    if (isLoaded) {
      passFocusToHeading();
    }
  }, [isLoaded]);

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

  // When the trolley hits: show the results, give the Next button the focus, and let screen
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

  // Show the dilemma at index in list, or the end screen when index is past the end.
  // flushSync draws the new dilemma at once, so its question can take the focus. The end screen has
  // no heading yet: it takes the focus itself when its numbers have loaded.
  // round: the round the tram drives on from, or null.
  function moveTo(list, index, newMessage, round = null) {
    flushSync(() => {
      setTram(getTram());
      setPreviousRound(round);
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
    showPageTop();
  }

  // A new game from the end screen, with another tram. The server has none of the player's answers now.
  function startOver() {
    changeTram();
    setTile(0);
    const openDilemmas = dilemmas.map((item) => ({ ...item, pickedOptionId: null }));
    moveTo(openDilemmas, 0, null);
  }

  async function pickOption(optionId) {
    // Start the trolley at once, or when it has arrived. The results come in while it drives.
    const resultsDelayMs = getResultsDelay(dilemma.options) * 1000;
    hitTime.current = Math.max(performance.now(), arrivalTime.current) + resultsDelayMs;
    setPickedOptionId(optionId);
    setIsAnswerLate(false);
    setMessage(null);
    try {
      const voteResults = await sendVote(dilemma.id, optionId);
      // The server keeps the first vote, for example one from another tab. The trolley then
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
      const { options } = dilemma;
      if (isDerailed(getStakes(options), getSide(options, voteResults.pickedOptionId))) {
        preloadTram(changeTram());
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

  function goToNextDilemma() {
    setTile((current) => (current + 1) % TILE_COUNT);
    const round = {
      stakes: getStakes(dilemma.options),
      pickedSide: getSide(dilemma.options, pickedOptionId),
      tram,
    };
    moveTo(dilemmas, nextIndex, null, round);
  }

  const resultTexts = results ? describeResults(results, dilemma, dilemmas) : null;
  const hasPicked = pickedOptionId !== null;
  // Before the vote, the dolls on the track of the pointed option get worried, once the tram is there.
  const atRiskSide = hasPicked || isArriving ? null : getSide(dilemma.options, pointedOptionId);

  return (
    // The scene takes the height that is left over, so the whole game fits on one screen. Every
    // other part has a fixed height, so the scene keeps its size: at the vote and on every dilemma.
    // Height that the scene cannot use is shared above and below the whole game.
    // On a short wide screen (a phone on its side) the scene is on the left and the choices on
    // the right, so both are in view. The two column boxes are "contents" in the other layouts:
    // their children are then laid out as if the boxes were not there.
    // --results-delay: the result bars in index.css wait for the trolley.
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
          <PaintedScene
            key={`${dilemma.id}-${driveCount}`}
            pickedSide={isArriving ? null : getSide(dilemma.options, pickedOptionId)}
            stakes={getStakes(dilemma.options)}
            tram={tram}
            atRiskSide={atRiskSide}
            tile={tile}
            arrivingFrom={previousRound}
          />
        </div>
      </div>

      <div className="contents short-wide:flex short-wide:w-[52%] short-wide:shrink-0 short-wide:flex-col short-wide:justify-center short-wide:gap-2">
        <Question text={dilemma.text} ref={questionRef} />

        <div className="toy-answers grid grid-cols-2 gap-3 max-[19rem]:grid-cols-1 sm:gap-6">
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
            <div
              className={`flex flex-col items-center gap-2 short:gap-1.5 ${areResultsShown ? "fade-up" : "invisible"}`}
            >
              <p className="text-lg leading-snug font-bold text-balance sm:text-2xl sm:leading-8 short-wide:text-base short-wide:leading-snug short-wide:max-[52rem]:text-sm">
                {resultTexts.sentence}
              </p>
              {/* One row on a wide screen. On a phone, the credit gets its own row, and -mx-3 lets the
                longest one run into the page padding, so it stays one row at 320px. */}
              <div className="flex flex-wrap items-baseline justify-center gap-x-3 text-sm text-balance text-muted">
                <p>{resultTexts.details}</p>
                {resultTexts.comparison && (
                  <p className="font-semibold text-ink">{resultTexts.comparison}</p>
                )}
                {resultTexts.credit && (
                  <p className="-mx-3 w-[calc(100%+1.5rem)] shrink-0 text-xs max-[19rem]:mx-0 max-[19rem]:w-full sm:mx-0 sm:w-auto">
                    {resultTexts.credit}
                  </p>
                )}
              </div>
              <button
                ref={nextButtonRef}
                type="button"
                className={primaryButton}
                onClick={goToNextDilemma}
              >
                {isLastDilemma ? "See your results" : "Next dilemma"}
                <ArrowRightIcon />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
