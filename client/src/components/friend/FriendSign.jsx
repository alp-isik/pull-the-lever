// The sign on the end screen for a player who came by the link of a friend: how much the two agree, and the way to the
// page that compares them.
import { Link } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { numbersSign, secondaryButton } from "../../styles/classes.js";
import { ArrowRightIcon } from "../icons.jsx";
import { compareAnswers } from "./compare.js";
import { describeAgreement } from "./friendTexts.js";

// friend: from getSavedFriend. answers: of the player, from getAnswers.
export default function FriendSign({ friend, answers }) {
  const agreement = compareAnswers(answers, friend.answers);
  // The dilemmas of the friend left the game while the player played.
  if (agreement.total === 0) {
    return null;
  }
  return (
    <div
      className={`${numbersSign} flex flex-wrap items-center justify-between gap-x-4 gap-y-3 self-stretch max-md:mb-5 max-md:justify-center max-md:text-center`}
    >
      <p>
        <span className="block text-sm text-muted">You and your friend</span>
        <span className="block text-xl font-extrabold tracking-tight">
          {describeAgreement(agreement)}
        </span>
      </p>
      <Link to={{ pathname: pagePaths.friend, hash: friend.hash }} className={secondaryButton}>
        See where you differ
        <ArrowRightIcon />
      </Link>
    </div>
  );
}
