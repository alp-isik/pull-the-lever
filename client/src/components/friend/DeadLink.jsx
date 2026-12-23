// The page of a link that compares nothing: a part of it is missing, or the game has other dilemmas now.
import { useEffect, useLayoutEffect } from "react";
import { Link } from "react-router";
import { pagePaths } from "../../../../shared/pagePaths.js";
import { passFocusToHeading } from "../../browser/pageStart.js";
import { largePrimaryButton, largeSecondaryButton } from "../../styles/classes.js";
import MessagePage from "../MessagePage.jsx";
import { hideRide } from "../scene/tram/rideControl.js";

const TEXTS = {
  broken: {
    title: "This link took the wrong track.",
    text: "A part of it got lost on the way. Ask your friend to send it again. Or play first: your answers stay, so you can compare them later.",
  },
  old: {
    title: "This link is from an older game.",
    text: "All the dilemmas in it have changed since then, so there is nothing to compare. Play the new ones, and ask your friend to do the same.",
  },
};

// reason: "broken" or "old".
export default function DeadLink({ reason }) {
  const { title, text } = TEXTS[reason];

  // There is no trolley here to ride with.
  useLayoutEffect(() => hideRide(), []);
  useEffect(() => passFocusToHeading(), []);

  return (
    <MessagePage title={title} text={text}>
      <Link to={pagePaths.play} className={largePrimaryButton}>
        Play
      </Link>
      <Link to={pagePaths.home} className={largeSecondaryButton}>
        Back to the start
      </Link>
    </MessagePage>
  );
}
