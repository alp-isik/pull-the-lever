import { useId, useMemo, useState } from "react";
import { Link } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { getPlayerSummary } from "../../api.js";
import useLoad from "../../browser/useLoad.js";
import {
  largePrimaryButton,
  largeSecondaryButton,
  pageTitle,
  photoBox,
  quietLinks,
} from "../../styles/classes.js";
import ActionButton from "../ActionButton.jsx";
import { getAnswers } from "../friend/friendLink.js";
import FriendSign from "../friend/FriendSign.jsx";
import { getSavedFriend } from "../friend/savedFriend.js";
import ShareLink from "../friend/ShareLink.jsx";
import LoadError from "../LoadError.jsx";
import MessagePage from "../MessagePage.jsx";
import Notice from "../Notice.jsx";
import GroupPhoto from "../photo/GroupPhoto.jsx";
import { getHits } from "../photo/hits.js";
import { getBoardText } from "../photo/photoText.js";
import PrivacyLink from "../PrivacyLink.jsx";
import ReportLink from "../ReportLink.jsx";
import { useHiddenTramButton } from "../scene/tram/tramControl.js";
import { countWord } from "../words.js";
import AgreementNumbers from "./AgreementNumbers.jsx";
import { AllAnswers, HottestTakes } from "./AnswerLists.jsx";
import EndButtons from "./EndButtons.jsx";
import ShareVerdict from "./ShareVerdict.jsx";
import { NEW_GAME } from "./useRound.js";
import { getVerdict } from "./verdict.js";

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

// The lines of the verdict as the stops of a line, like a metro map. On a phone the first one, which explains the title,
// is a plain line right under it, and the others are the stops.
function VerdictLines({ lines }) {
  return (
    <ul className="flex max-w-2xl flex-col max-md:contents">
      {lines.map((line) => (
        <li
          key={line}
          className="group relative pb-2.5 pl-7 text-[1.0625rem] leading-snug text-pretty max-[24.375rem]:text-base last:pb-0 max-md:order-1 max-md:first:-order-1 max-md:first:pb-4 max-md:first:pl-0 max-md:first:text-center max-md:first:text-balance max-md:[&:nth-child(2)]:mt-3"
        >
          {/* The line runs from this stop to the next one. 12px is the middle of the first row. */}
          <span className="absolute top-3 bottom-[-0.75rem] left-1.5 w-1 bg-main group-last:hidden max-md:group-first:hidden" />
          <span className="absolute top-1 left-0 size-4 rounded-full border-3 border-main bg-paper max-md:group-first:hidden" />
          {line}
        </li>
      ))}
    </ul>
  );
}

// The end screen: the group photo of everyone the player hit, what the player's own answers say, and how
// often they agreed with everyone else.
// waitingFor: from useRound.js. An answered dilemma that opens again can have to wait for its pictures.
// onStartOver() starts a new game, when the server has none of the player's answers.
// onReplay(dilemmaId) opens one question again.
export default function SummaryScreen({ waitingFor, onStartOver, onReplay }) {
  const [summary, setSummary] = useState(null);
  const { errorMessage, load } = useLoad(getPlayerSummary, setSummary);
  const boardId = useId();
  const hits = useMemo(() => getHits(summary?.picks ?? []), [summary]);

  useHiddenTramButton();

  if (errorMessage) {
    return (
      <section className="pt-6">
        <LoadError message={errorMessage} onTryAgain={load} />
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
        <ActionButton
          type="button"
          className={largePrimaryButton}
          isBusy={waitingFor === NEW_GAME}
          label="Play again"
          busyLabel="Loading…"
          onClick={onStartOver}
        />
        <Link to={pagePaths.home} className={largeSecondaryButton}>
          Back to the start
        </Link>
      </MessagePage>
    );
  }

  const verdict = getVerdict(summary.picks);
  const answers = getAnswers(summary.picks);
  const friend = getSavedFriend();
  // Only dilemmas with at least 5 votes (minVotesForResult) count in the three numbers. Without any, such
  // as for the first players, the numbers would be 0, 0 and 0, so they do not show.
  const hasSortedPicks = summary.counts.notEnoughData < summary.answered;
  const answerCount = countWord(summary.answered, "answer", "answers");
  const photo = {
    hits,
    title: verdict.title ? `${verdict.title}.` : `I gave ${answerCount}.`,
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

        {/* On a phone everything is in one column: the title, the line that explains it, the friend, the buttons, the other
            lines, the numbers. So the photo, what it says and its button are in the first view. The two columns and the
            list are "contents" there, and the order classes do the rest. */}
        <div className="mt-4 grid grid-cols-1 gap-x-10 sm:mt-5 md:grid-cols-[1fr_19rem]">
          <div className="max-md:contents md:flex md:flex-col md:gap-5">
            {/* The heading takes the focus, below the photo. So a screen reader says the board with it. */}
            <h1
              tabIndex={-1}
              aria-describedby={boardId}
              className={`${pageTitle} text-balance max-md:-order-2 max-md:mb-2 max-md:text-center sm:text-5xl`}
            >
              {verdict.title ? `${verdict.title}.` : `You gave ${answerCount}.`}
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
            {hasSortedPicks && <AgreementNumbers summary={summary} />}
          </div>
        </div>
      </div>

      {summary.counts.notEnoughData > 0 && <Notice>{describeUnsortedPicks(summary)}</Notice>}

      <HottestTakes picks={summary.picks} />

      <AllAnswers picks={summary.picks} waitingFor={waitingFor} onReplay={onReplay} />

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
