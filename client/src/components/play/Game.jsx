// Shows one game, from the first open question to the end screen: the question, the answers, the results, and the painted
// scene (scene/PaintedScene.jsx). The rules of the game are in round.js, and useRound.js plays it.
import { useState } from "react";
import { pageTexts } from "../../../../shared/pageTexts.js";
import useLateText from "../../browser/useLateText.js";
import usePageTitle from "../../browser/usePageTitle.js";
import { quietButton, sceneBox, skyRoom } from "../../styles/classes.js";
import { doesSplitTellOnFriend, isAgainstFriend } from "../friend/gameAgainstFriend.js";
import Notice from "../Notice.jsx";
import { getAct } from "../scene/cast/acts.js";
import PaintedScene from "../scene/PaintedScene.jsx";
import { PicturesToLoad } from "../scene/pictures/sprites.js";
import { PICTURES_TEXT } from "../scene/pictures/usePictureWait.js";
import { PLACES } from "../scene/tram/trams.js";
import AnswerCards from "./AnswerCards.jsx";
import DilemmaLine from "./DilemmaLine.jsx";
import { countUnanswered } from "./dilemmaList.js";
import Question from "./Question.jsx";
import { getNextIndex } from "./round.js";
import { getSide, getStakes } from "./sides.js";
import SkipToEnd from "./SkipToEnd.jsx";
import SummaryScreen from "./SummaryScreen.jsx";
import UnderAnswers from "./UnderAnswers.jsx";
import useRound, { NEXT_DILEMMA } from "./useRound.js";
import VoteResults from "./VoteResults.jsx";
import { describeResults } from "./voteTexts.js";

const SAVING_TEXT = "Saving your vote…";
// SAVING_TEXT waits this long after the hit, so it does not flash.
const SAVING_WAIT_MS = 500;

// loadedDilemmas: from the server, each with the player's pick.
export default function Game({ loadedDilemmas }) {
  const {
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
  } = useRound(loadedDilemmas);
  const { dilemmas, currentIndex, phase, pickedOptionId, results, tram } = game;
  const { isArriving, previousRound } = game;
  // Why the scene is not whole yet, or null.
  const [waitText, setWaitText] = useState(null);

  const isFinished = dilemmas.length > 0 && currentIndex >= dilemmas.length;
  usePageTitle(isFinished ? "Your verdict" : pageTexts.play.title);

  const hasPicked = pickedOptionId !== null;
  // The tram stands still after a press on an answer.
  const lateTramText = useLateText(PICTURES_TEXT, hasPicked && !arePicturesReady);
  // After a derail the next city must load first.
  const lateNextText = useLateText(PICTURES_TEXT, waitingFor === NEXT_DILEMMA);
  // The tram has hit, and the server has not answered yet.
  const isWaitingForResults = phase === "hit" && results === null;
  const lateAnswerText = useLateText(SAVING_TEXT, isWaitingForResults, SAVING_WAIT_MS);

  if (dilemmas.length === 0) {
    return (
      <section className="flex flex-col items-start pt-6">
        <Notice>No dilemmas yet. Come back soon.</Notice>
      </section>
    );
  }
  if (isFinished) {
    return <SummaryScreen waitingFor={waitingFor} onStartOver={startOver} onReplay={replay} />;
  }

  const dilemma = dilemmas[currentIndex];
  const isLastDilemma = getNextIndex(game) === dilemmas.length;
  // The results show from the hit on, also those on the cards. Until then the words are invisible: they take their
  // room, so the scene does not shrink at the hit.
  const areResultsShown = phase === "hit" && results !== null;
  const isSplitHidden = doesSplitTellOnFriend(results, dilemma);

  // On the way from one place into another, both are in sight, so the name waits.
  const isBetweenPlaces = isArriving && previousRound.tram !== tram;
  const isRewinding = phase === "rewinding";
  const isOpenAgain = !hasPicked && dilemma.pickedOptionId !== null;
  const isEveryOneAnswered = countUnanswered(dilemmas) === 0;
  const isJumpLocked = isArriving || (hasPicked && !areResultsShown);

  const pickedSide = getSide(dilemma.options, pickedOptionId);
  // The side of the drive in the scene, also while it runs back.
  const drivenSide = canSceneMove ? pickedSide : null;
  const isBeforeVote = canDollsReact && !hasPicked;
  // Before the vote, the dolls on the track of the pointed option get scared.
  const atRiskSide = isBeforeVote ? getSide(dilemma.options, game.pointedOptionId) : null;
  // After an early vote, those of the picked one stay in fear until the tram can go.
  const waitingSide = canDollsReact && !canSceneMove ? pickedSide : null;

  return (
    // The scene takes the height that is left over, so the whole game fits on one screen. Every
    // other part has a fixed height, so the scene keeps its size: at the vote and on every dilemma.
    // Height that the scene cannot use is shared above and below the whole game.
    // On an upright phone the question is over the scene, on the sky, and the scene has the room down to the
    // answers. So the people are as big as the width of the phone lets them be.
    // On a short wide screen (a phone on its side) the scene is on the left and the choices on
    // the right, so both are in view. The two column boxes are "contents" in the other layouts:
    // their children are then laid out as if the boxes were not there.
    <section className="relative flex flex-1 flex-col justify-center gap-2 -mb-3 sm:gap-4 sm:short:gap-2 short-wide:mb-0 short-wide:flex-row short-wide:gap-5">
      <div className="contents short-wide:flex short-wide:flex-1 short-wide:flex-col short-wide:gap-2">
        <DilemmaLine
          place={PLACES[tram]}
          isPlaceShown={!isBetweenPlaces}
          number={currentIndex + 1}
          total={dilemmas.length}
          isAgainstFriend={isAgainstFriend(dilemmas)}
        />

        <div className={`${sceneBox} ${skyRoom.behindQuestion} short-wide:mx-0`}>
          {/* key: a new dilemma gets a new scene, so the tram starts from its wait again. */}
          <PicturesToLoad value={picturesToLoad}>
            <PaintedScene
              key={dilemma.id}
              pickedSide={drivenSide}
              hasPressedRewind={isRewinding || phase === "rewound"}
              onRewound={openQuestion}
              waitingSide={waitingSide}
              stakes={getStakes(dilemma.options)}
              tram={tram}
              onTramChange={
                isBeforeVote ? (city) => dispatch({ type: "tram changed", tram: city }) : null
              }
              onTramPress={() => dispatch({ type: "tram pressed" })}
              isWhole={isSceneWhole}
              onWhole={showScene}
              onWait={setWaitText}
              atRiskSide={atRiskSide}
              tile={game.tile}
              steps={game.steps}
              previousRound={previousRound}
              onArrived={() => dispatch({ type: "arrived" })}
              act={getAct(dilemma.key)}
            />
          </PicturesToLoad>
        </div>
      </div>

      <div className="contents short-wide:flex short-wide:relative short-wide:w-[52%] short-wide:shrink-0 short-wide:flex-col short-wide:self-center short-wide:gap-2">
        <Question text={dilemma.text} isReplaced={areResultsShown} />

        <AnswerCards
          options={dilemma.options}
          pickedOptionId={pickedOptionId}
          lastPickId={isOpenAgain ? dilemma.pickedOptionId : null}
          results={(areResultsShown || isRewinding) && !isSplitHidden ? results : null}
          isRewinding={isRewinding}
          canPreload={picturesToLoad !== "shown"}
          onPick={pickOption}
          onPointAt={(optionId) => dispatch({ type: "pointed", optionId })}
        />

        <UnderAnswers
          message={game.message}
          hint={hasPicked ? null : (waitText ?? "Pick a track.")}
          lateText={lateTramText ?? lateAnswerText}
        >
          {isOpenAgain && isEveryOneAnswered && (
            <button
              type="button"
              className={quietButton}
              aria-disabled={isJumpLocked}
              onClick={isJumpLocked ? undefined : () => jumpTo(dilemmas.length)}
            >
              Back to your verdict
            </button>
          )}
          {results && (
            <VoteResults
              texts={describeResults(results, dilemma, dilemmas, isSplitHidden)}
              isShown={areResultsShown}
              lateText={lateNextText}
              isLastDilemma={isLastDilemma}
              onRewind={rewind}
              onNext={goToNextDilemma}
            />
          )}
        </UnderAnswers>
      </div>
      {import.meta.env.DEV && !isJumpLocked && (
        <SkipToEnd dilemmas={dilemmas} onEnd={(list) => jumpTo(list.length, list)} />
      )}
    </section>
  );
}
