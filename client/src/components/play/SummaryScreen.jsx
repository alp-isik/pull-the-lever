import { useEffect, useEffectEvent, useState } from "react";
import { Link } from "react-router";
import { getPlayerSummary } from "../../api.js";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { passFocusToHeading } from "../../browser/pageStart.js";
import { formatPercent, formatSmallPercent } from "./percent.js";
import { getVerdict } from "./verdict.js";
import EndButtons from "./EndButtons.jsx";
import { ChevronDownIcon } from "../icons.jsx";
import LoadError from "../LoadError.jsx";
import Notice from "../Notice.jsx";
import PrivacyLink from "../PrivacyLink.jsx";
import ReportLink from "../ReportLink.jsx";
import ShareVerdict from "./ShareVerdict.jsx";
import {
  card,
  largePrimaryButton,
  largeSecondaryButton,
  openingLine,
  quietLinks,
} from "../styles.js";

const HOT_TAKES_TO_SHOW = 3;

const categoryLabels = {
  mainstream: "Mainstream",
  closeCall: "Close call",
  hotTake: "Hot take",
  notEnoughData: "Too few votes",
};

function findHottestTakes(picks) {
  return picks
    .filter((pick) => pick.category === "hotTake")
    .sort((first, second) => first.agreePercent - second.agreePercent)
    .slice(0, HOT_TAKES_TO_SHOW);
}

function describeUnsortedPicks({ counts, answered, minVotesForResult: minVotes }) {
  const count = counts.notEnoughData;
  if (count === answered) {
    return `You are one of the first players, so it is too early to compare your picks. Each dilemma needs ${minVotes} votes for that. Come back later to see where they land.`;
  }
  if (count === 1) {
    return `1 of your picks has fewer than ${minVotes} votes, so it is not sorted yet. Come back later to see where it lands.`;
  }
  return `${count} of your picks have fewer than ${minVotes} votes, so they are not sorted yet. Come back later to see where they land.`;
}

function StatTile({ value, label, hint }) {
  return (
    <div className={card}>
      <p className="text-5xl font-extrabold tabular-nums">{value}</p>
      <p className="mt-2 font-semibold">{label}</p>
      <p className="text-sm text-muted">{hint}</p>
    </div>
  );
}

// The lines of the verdict as the stops of a line, like a metro map.
function VerdictLines({ lines }) {
  return (
    <ul className="mt-2 flex max-w-2xl flex-col">
      {lines.map((line) => (
        <li
          key={line}
          className="group relative pb-3 pl-7 text-lg leading-snug text-pretty max-[24.375rem]:text-base last:pb-0"
        >
          {/* The line runs from this stop to the next one. 12px is the middle of the first row. */}
          <span className="absolute top-3 bottom-[-0.75rem] left-1.5 w-1 bg-main group-last:hidden" />
          <span className="absolute top-1 left-0 size-4 rounded-full border-3 border-main bg-paper" />
          {line}
        </li>
      ))}
    </ul>
  );
}

// The end screen: what the player's own answers say, and how often they agreed with everyone else.
// onStartOver() starts a new game, when the server has none of the player's answers.
export default function SummaryScreen({ onStartOver }) {
  const [summary, setSummary] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  function loadSummary() {
    return getPlayerSummary()
      .then((playerSummary) => {
        setErrorMessage(null);
        setSummary(playerSummary);
      })
      .catch((error) => setErrorMessage(error.message));
  }

  // useEffectEvent lets the effect call loadSummary once, at the start, without listing it as a
  // dependency. The "Try again" button calls it too.
  const loadSummaryOnMount = useEffectEvent(loadSummary);
  useEffect(() => {
    loadSummaryOnMount();
  }, []);

  useEffect(() => {
    if (summary) {
      passFocusToHeading();
    }
  }, [summary]);

  if (errorMessage) {
    return (
      <section className="pt-6">
        <LoadError message={errorMessage} onTryAgain={loadSummary} />
      </section>
    );
  }
  if (!summary) {
    return <p className="pt-6 text-muted">Counting your votes…</p>;
  }

  // The player comes here after an answer to every dilemma, so without answers the browser did not
  // send the cookie back.
  if (summary.answered === 0) {
    return (
      <section className="flex flex-col items-start gap-4 pt-6">
        <h1
          tabIndex={-1}
          className="text-4xl font-extrabold tracking-tight text-balance outline-none"
        >
          No verdict this time.
        </h1>
        <p className="text-pretty text-muted">
          Your votes count, but the game does not know which ones are yours. Your browser blocks its
          cookie. Allow cookies for this site and play again to get your verdict.
        </p>
        {/* Nothing to delete, so it does not ask first. */}
        <div className="flex flex-wrap gap-3">
          <button type="button" className={largePrimaryButton} onClick={onStartOver}>
            Play again
          </button>
          <Link to={pagePaths.home} className={largeSecondaryButton}>
            Back to the start
          </Link>
        </div>
      </section>
    );
  }

  const hottestTakes = findHottestTakes(summary.picks);
  const verdict = getVerdict(summary.picks);
  // Only dilemmas with at least 5 votes (minVotesForResult) count in the three numbers. Without any, such
  // as for the first players, the numbers would be 0, 0 and 0, so they do not show.
  const hasSortedPicks = summary.counts.notEnoughData < summary.answered;
  const decisions = `You made ${summary.answered} ${summary.answered === 1 ? "decision" : "decisions"}.`;

  return (
    <section className="flex flex-col gap-10 pt-6">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-bold tracking-widest text-muted uppercase">End of the line</p>
        <h1
          tabIndex={-1}
          className="text-4xl font-extrabold tracking-tight text-balance outline-none sm:text-5xl"
        >
          {verdict.title ? `${verdict.title}.` : decisions}
        </h1>
        {verdict.lines.length > 0 && <VerdictLines lines={verdict.lines} />}
      </header>

      {hasSortedPicks && (
        <div className="flex flex-col gap-4">
          <p className="text-lg text-muted">
            {verdict.title && `${decisions} `}Here is how your picks compare with everyone else's.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatTile
              value={summary.counts.mainstream}
              label="Mainstream"
              hint={`${summary.mainstreamPercent}% or more agreed with you`}
            />
            <StatTile
              value={summary.counts.closeCall}
              label="Close calls"
              hint="People were split"
            />
            <StatTile
              value={summary.counts.hotTake}
              label="Hot takes"
              hint={`${summary.hotTakePercent}% or fewer agreed with you`}
            />
          </div>
        </div>
      )}

      {summary.counts.notEnoughData > 0 && <Notice>{describeUnsortedPicks(summary)}</Notice>}

      <ShareVerdict verdict={verdict} />

      {hottestTakes.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-bold">Your hottest takes</h2>
          {hottestTakes.map((pick) => (
            <div key={pick.dilemmaId} className={card}>
              <p className="wrap-break-word text-muted">{pick.dilemmaText}</p>
              <p className="mt-2 font-semibold">
                You picked "{pick.pickedText}".{" "}
                {formatSmallPercent(pick.agreePercent, pick.agreeVotes)} agreed.
              </p>
            </div>
          ))}
        </div>
      )}

      <details className={`group ${card}`}>
        <summary className={openingLine}>
          All your answers
          <ChevronDownIcon />
        </summary>
        <ul className="mt-4 divide-y-2 divide-line">
          {summary.picks.map((pick) => (
            <li
              key={pick.dilemmaId}
              className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between sm:gap-6"
            >
              <span className="min-w-0 wrap-break-word text-muted">{pick.dilemmaText}</span>
              <span className="shrink-0 font-semibold">
                {pick.pickedText} ·{" "}
                {formatPercent(pick.agreePercent, pick.agreeVotes, pick.totalVotes)} ·{" "}
                {categoryLabels[pick.category]}
              </span>
            </li>
          ))}
        </ul>
      </details>

      {/* Same as on the front page: the main action on the left, Suggest on the right, and the
          small links at the bottom. */}
      <div className="flex flex-col items-center gap-4">
        <EndButtons onStartOver={onStartOver} />
        <div className={quietLinks}>
          <PrivacyLink />
          <ReportLink from="results" />
        </div>
      </div>
    </section>
  );
}
