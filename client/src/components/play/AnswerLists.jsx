// The two lists at the end of the end screen: the hottest takes of the player, and all the answers.
// In both, picks: from the summary of the server.
import useLateText from "../../browser/useLateText.js";
import { card, openingLine, quietButton, sameSpot } from "../../styles/classes.js";
import { ChevronDownIcon } from "../icons.jsx";
import { describeSide } from "../friend/friendTexts.js";
import { PICTURES_TEXT } from "../scene/pictures/usePictureWait.js";
import { formatPercent, formatSmallPercent } from "./percent.js";

const HOT_TAKES_TO_SHOW = 3;

const categoryLabels = {
  mainstream: "Mainstream",
  closeCall: "Close call",
  hotTake: "Hot take",
  notEnoughData: "Too few votes",
};

// The picks that the fewest players agreed with, the loneliest one first.
function findHottestTakes(picks) {
  return picks
    .filter((pick) => pick.category === "hotTake")
    .sort((first, second) => first.agreePercent - second.agreePercent)
    .slice(0, HOT_TAKES_TO_SHOW);
}

// "You hit your grandma to save the baby." The question does not say it alone: "Same baby. But look again..."
function describePick({ pickedPosition, trackLabel, savedTrackLabel }) {
  const options = [
    { position: pickedPosition, trackLabel },
    { position: 1 - pickedPosition, trackLabel: savedTrackLabel },
  ];
  return describeSide(options, pickedPosition, false);
}

export function HottestTakes({ picks }) {
  const hottestTakes = findHottestTakes(picks);
  if (hottestTakes.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold">Your hottest takes</h2>
      {hottestTakes.map((pick) => (
        <div key={pick.dilemmaId} className={card}>
          <p className="font-semibold text-pretty wrap-break-word">{describePick(pick)}</p>
          <p className="mt-1 text-muted">
            {formatSmallPercent(pick.agreePercent, pick.agreeVotes)} did the same.
          </p>
        </div>
      ))}
    </div>
  );
}

// The button of one answer. While its question waits long for the pictures, it says so, in a word that fits its place.
function ReplayButton({ pick, isWaiting, onReplay }) {
  const lateText = useLateText(PICTURES_TEXT, isWaiting);
  return (
    <button
      type="button"
      className={`${quietButton} ${sameSpot} text-right whitespace-nowrap`}
      aria-label={`Play it again: ${pick.dilemmaText}`}
      onClick={() => onReplay(pick.dilemmaId)}
    >
      <span className={lateText ? "invisible" : ""}>Play it again</span>
      {lateText && <span>Loading…</span>}
    </button>
  );
}

// waitingFor: from useRound.js. onReplay(dilemmaId) opens one question again.
export function AllAnswers({ picks, waitingFor, onReplay }) {
  return (
    <details className={`group ${card}`}>
      <summary className={openingLine}>
        All your answers
        <ChevronDownIcon />
      </summary>
      <ul className="mt-4 divide-y-2 divide-line">
        {picks.map((pick) => (
          <li
            key={pick.dilemmaId}
            className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-6"
          >
            <span className="min-w-0 wrap-break-word text-muted">{pick.dilemmaText}</span>
            <span className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-4 sm:flex-col sm:items-end sm:justify-start">
              <span className="font-semibold">
                {pick.pickedText} ·{" "}
                {formatPercent(pick.agreePercent, pick.agreeVotes, pick.totalVotes)} ·{" "}
                {categoryLabels[pick.category]}
              </span>
              <ReplayButton
                pick={pick}
                isWaiting={waitingFor === pick.dilemmaId}
                onReplay={onReplay}
              />
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
