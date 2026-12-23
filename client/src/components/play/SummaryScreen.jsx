import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { getPlayerSummary } from "../../api.js";
import { passFocusToHeading } from "../../browser/pageStart.js";
import {
  card,
  largePrimaryButton,
  largeSecondaryButton,
  numbersSign,
  openingLine,
  pageTitle,
  photoBox,
  quietButton,
  quietLinks,
} from "../../styles/classes.js";
import { getAnswers } from "../friend/friendLink.js";
import FriendSign from "../friend/FriendSign.jsx";
import { getSavedFriend } from "../friend/savedFriend.js";
import ShareLink from "../friend/ShareLink.jsx";
import { ChevronDownIcon } from "../icons.jsx";
import LoadError from "../LoadError.jsx";
import MessagePage from "../MessagePage.jsx";
import Notice from "../Notice.jsx";
import GroupPhoto from "../photo/GroupPhoto.jsx";
import { getHits } from "../photo/hits.js";
import { getBoardText } from "../photo/photoText.js";
import PrivacyLink from "../PrivacyLink.jsx";
import ReportLink from "../ReportLink.jsx";
import { hideRide } from "../scene/tram/rideControl.js";
import { countWord } from "../words.js";
import EndButtons from "./EndButtons.jsx";
import { formatPercent, formatSmallPercent } from "./percent.js";
import ShareVerdict from "./ShareVerdict.jsx";
import { getVerdict } from "./verdict.js";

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
    return `You're one of the first players, so it's too early to compare your picks. Each dilemma needs ${minVotes} votes for that. Come back later to see where they land.`;
  }
  if (count === 1) {
    return `1 of your picks has fewer than ${minVotes} votes, so it isn't sorted yet. Come back later to see where it lands.`;
  }
  return `${count} of your picks have fewer than ${minVotes} votes, so they aren't sorted yet. Come back later to see where they land.`;
}

// friend: from getSavedFriend, or null.
function describeBlockedCookie(friend) {
  const start =
    "Your votes count, but the game can't tell which ones are yours, because your browser blocks its cookie. Allow cookies for this site and play again to get your verdict";
  return friend ? `${start}, and to see where you and your friend differ.` : `${start}.`;
}

// One of the three numbers, on the sign next to the verdict.
function StatRow({ value, label, hint }) {
  return (
    <li className="flex items-center gap-3 border-t-2 border-line py-2 last:pb-0">
      <span className="min-w-11 text-4xl font-extrabold tabular-nums">{value}</span>
      <span className="leading-snug">
        <span className="block font-semibold">{label}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
    </li>
  );
}

// The lines of the verdict as the stops of a line, like a metro map.
function VerdictLines({ lines }) {
  return (
    <ul className="flex max-w-2xl flex-col max-md:order-1 max-md:mt-3">
      {lines.map((line) => (
        <li
          key={line}
          className="group relative pb-2.5 pl-7 text-[1.0625rem] leading-snug text-pretty max-[24.375rem]:text-base last:pb-0"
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

// The end screen: the group photo of everyone the player hit, what the player's own answers say, and how
// often they agreed with everyone else.
// onStartOver() starts a new game, when the server has none of the player's answers. onReplay(dilemmaId) opens one question
// again.
export default function SummaryScreen({ onStartOver, onReplay }) {
  const [summary, setSummary] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const boardId = useId();
  const hits = useMemo(() => getHits(summary?.picks ?? []), [summary]);

  function loadSummary() {
    return getPlayerSummary()
      .then((playerSummary) => {
        setErrorMessage(null);
        setSummary(playerSummary);
      })
      .catch((error) => setErrorMessage(error.message));
  }

  // There is no trolley here to ride with.
  useLayoutEffect(() => hideRide(), []);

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
      <MessagePage title="No verdict this time." text={describeBlockedCookie(getSavedFriend())}>
        {/* Nothing to delete, so it does not ask first. */}
        <button type="button" className={largePrimaryButton} onClick={onStartOver}>
          Play again
        </button>
        <Link to={pagePaths.home} className={largeSecondaryButton}>
          Back to the start
        </Link>
      </MessagePage>
    );
  }

  const hottestTakes = findHottestTakes(summary.picks);
  const verdict = getVerdict(summary.picks);
  const answers = getAnswers(summary.picks);
  const friend = getSavedFriend();
  // Only dilemmas with at least 5 votes (minVotesForResult) count in the three numbers. Without any, such
  // as for the first players, the numbers would be 0, 0 and 0, so they do not show.
  const hasSortedPicks = summary.counts.notEnoughData < summary.answered;
  const decisionCount = countWord(summary.answered, "decision", "decisions");
  const photo = {
    hits,
    title: verdict.title ? `${verdict.title}.` : `I made ${decisionCount}.`,
    board: getBoardText(summary.picks, hits, "me"),
  };

  return (
    <section className="flex flex-col gap-10">
      <div className="flex flex-col">
        <p className="mb-1 text-center text-sm font-bold tracking-widest text-muted uppercase">
          End of the line
        </p>
        <div className={photoBox}>
          <GroupPhoto
            hits={hits}
            board={getBoardText(summary.picks, hits, "you")}
            boardId={boardId}
          />
        </div>

        {/* On a phone everything is in one column: the title, the friend, the buttons, the lines, the numbers. The two
            columns are "contents" there, and the lines and the numbers go to the end. */}
        <div className="mt-4 grid grid-cols-1 gap-x-10 sm:mt-5 md:grid-cols-[1fr_19rem]">
          <div className="max-md:contents md:flex md:flex-col md:gap-5">
            {/* The heading takes the focus, below the photo. So a screen reader says the board with it. */}
            <h1
              tabIndex={-1}
              aria-describedby={boardId}
              className={`${pageTitle} text-balance max-md:mb-2 max-md:text-center sm:text-5xl`}
            >
              {verdict.title ? `${verdict.title}.` : `You made ${decisionCount}.`}
            </h1>
            {friend && <FriendSign friend={friend} answers={answers} />}
            {verdict.lines.length > 0 && <VerdictLines lines={verdict.lines} />}
          </div>
          <div className="max-md:contents md:flex md:flex-col">
            <ShareVerdict verdict={verdict} photo={photo} answers={answers} />
            {/* A link can only tell the starter dilemmas apart. */}
            {answers.size > 0 && (
              <ShareLink
                kind="ask"
                answers={answers}
                label="Play against a friend"
                hint="They play blind, then see where you differ."
                className={largeSecondaryButton}
              />
            )}
            {hasSortedPicks && (
              <div className={`${numbersSign} max-md:order-2 max-md:mt-6 md:mt-4 md:self-stretch`}>
                <p className="pb-2 text-sm text-muted">Your {decisionCount}, compared</p>
                <ul>
                  <StatRow
                    value={summary.counts.mainstream}
                    label="Mainstream"
                    hint={`${summary.mainstreamPercent}% or more agreed with you`}
                  />
                  <StatRow
                    value={summary.counts.closeCall}
                    label="Close calls"
                    hint="People were split"
                  />
                  <StatRow
                    value={summary.counts.hotTake}
                    label="Hot takes"
                    hint={`${summary.hotTakePercent}% or fewer agreed with you`}
                  />
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {summary.counts.notEnoughData > 0 && <Notice>{describeUnsortedPicks(summary)}</Notice>}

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
              <span className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-4 sm:flex-col sm:items-end sm:justify-start">
                <span className="font-semibold">
                  {pick.pickedText} ·{" "}
                  {formatPercent(pick.agreePercent, pick.agreeVotes, pick.totalVotes)} ·{" "}
                  {categoryLabels[pick.category]}
                </span>
                <button
                  type="button"
                  className={`${quietButton} whitespace-nowrap`}
                  aria-label={`Play it again: ${pick.dilemmaText}`}
                  onClick={() => onReplay(pick.dilemmaId)}
                >
                  Play it again
                </button>
              </span>
            </li>
          ))}
        </ul>
      </details>

      {/* Same as on the front page: the main action on the left, Suggest on the right, and the
          small links at the bottom. */}
      <div className="flex flex-col items-center gap-4">
        <EndButtons answers={answers} onStartOver={onStartOver} />
        <div className={quietLinks}>
          <PrivacyLink />
          <ReportLink from="results" />
        </div>
      </div>
    </section>
  );
}
