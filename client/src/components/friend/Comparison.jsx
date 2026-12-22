// The page of two friends who both played: on how many answers they agree, and their biggest fights.
import { useEffect, useLayoutEffect } from "react";
import { Link } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { passFocusToHeading } from "../../browser/pageStart.js";
import {
  largePrimaryButton,
  largeSecondaryButton,
  pageTitle,
  quietLinks,
} from "../../styles/classes.js";
import PhotoMoonlight from "../photo/PhotoMoonlight.jsx";
import PrivacyLink from "../PrivacyLink.jsx";
import ReportLink from "../ReportLink.jsx";
import { hideRide } from "../scene/tram/rideControl.js";
import { compareAnswers, findFights } from "./compare.js";
import Fight from "./Fight.jsx";
import { getAnswers } from "./friendLink.js";
import { commentAgreement, describeAgreement } from "./friendTexts.js";
import ShareLink from "./ShareLink.jsx";

function getFightsTitle(shown, count) {
  if (count > shown) {
    return `Your ${shown} biggest fights`;
  }
  return count === 1 ? "Your only fight" : `Your ${count} fights`;
}

// friend: from readFriendLink. dilemmas: the list with the player's picks. picks: from the summary.
export default function Comparison({ friend, dilemmas, picks }) {
  const answers = getAnswers(picks);
  const agreement = compareAnswers(answers, friend.answers);
  const comment = commentAgreement(agreement, friend.kind);
  const { fights, count } = findFights(dilemmas, picks, friend.answers);
  const hasGameChanged = agreement.total < Math.max(answers.size, friend.answers.size);

  // There is no trolley here to ride with.
  useLayoutEffect(() => hideRide(), []);
  useEffect(() => passFocusToHeading(), []);

  return (
    <section className="flex flex-col gap-8 pt-6">
      <PhotoMoonlight />
      <div className="grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-[1fr_19rem]">
        <div className="flex min-w-0 flex-col gap-2 max-md:text-center">
          <p className="text-sm font-bold tracking-widest text-muted uppercase">
            You and your friend
          </p>
          <h1 tabIndex={-1} className={`${pageTitle} text-balance sm:text-5xl`}>
            {describeAgreement(agreement)}
          </h1>
          {comment && <p className="text-lg text-pretty text-muted">{comment}</p>}
          {hasGameChanged && (
            <p className="text-sm text-pretty text-muted">
              Some questions changed between your two games. Only the ones that you both answered
              count.
            </p>
          )}
        </div>
        {friend.kind === "ask" ? (
          <ShareLink
            kind="back"
            answers={answers}
            label="Send your answers"
            hint="Then your friend sees this page too."
            className={largePrimaryButton}
          />
        ) : (
          <ShareLink
            kind="ask"
            answers={answers}
            label="Ask another friend"
            hint="They play blind, then you both see this."
            className={largePrimaryButton}
          />
        )}
      </div>

      {fights.length > 0 && (
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-bold">{getFightsTitle(fights.length, count)}</h2>
          <ol className="flex flex-col gap-4">
            {fights.map((fight, index) => (
              <Fight key={fight.dilemma.id} fight={fight} index={index} />
            ))}
          </ol>
        </div>
      )}

      <div className="flex flex-col items-center gap-4">
        <Link to={pagePaths.play} className={largeSecondaryButton}>
          See your own results
        </Link>
        <div className={quietLinks}>
          <PrivacyLink />
          <ReportLink from="results" />
        </div>
      </div>
    </section>
  );
}
