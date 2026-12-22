// The page of a link that compares nothing: a part of it is missing, or the game has other dilemmas now.
import { useEffect, useLayoutEffect } from "react";
import { Link } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { passFocusToHeading } from "../../browser/pageStart.js";
import {
  bigButtons,
  largePrimaryButton,
  largeSecondaryButton,
  pageTitle,
} from "../../styles/classes.js";
import { hideRide } from "../scene/tram/rideControl.js";

const TEXTS = {
  broken: {
    title: "This link took the wrong track.",
    text: "A part of it got lost on the way. Ask your friend to send it again. Or play first: your answers stay, so you can compare them later.",
  },
  old: {
    title: "This link is from an older game.",
    text: "All the questions in it have changed since then, so there is nothing to compare. Play the new ones, and ask your friend to do the same.",
  },
};

// reason: "broken" or "old".
export default function DeadLink({ reason }) {
  const { title, text } = TEXTS[reason];

  // There is no trolley here to ride with.
  useLayoutEffect(() => hideRide(), []);
  useEffect(() => passFocusToHeading(), []);

  return (
    <section className="flex flex-col items-start gap-4 pt-6">
      <h1 tabIndex={-1} className={`${pageTitle} text-balance`}>
        {title}
      </h1>
      <p className="max-w-2xl text-pretty text-muted">{text}</p>
      <div className={bigButtons}>
        <Link to={pagePaths.play} className={largePrimaryButton}>
          Play
        </Link>
        <Link to={pagePaths.home} className={largeSecondaryButton}>
          Back to the start
        </Link>
      </div>
    </section>
  );
}
