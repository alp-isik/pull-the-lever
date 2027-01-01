// What shows under the answers after a vote: the result in words, the button to the next dilemma, and the quiet one
// next to it that runs this one back.
import { useEffect, useEffectEvent, useRef } from "react";
import { announce } from "../../browser/announce.js";
import {
  inQuestionRoom,
  nextRow,
  primaryButton,
  rewindButton,
  sameSpot,
} from "../../styles/classes.js";
import { ArrowRightIcon, RewindIcon } from "../icons.jsx";

// texts: from describeResults in voteTexts.js. isShown: false until the tram hits. Until then the
// block is invisible, but takes its room. On a phone the words take the place of the question, so the
// button is right under the answers and the scene has the room between them.
// lateText: why the next dilemma does not come yet, or null. It takes the place of the small line, so nothing moves.
// When it shows, the Next button gets the focus, and screen readers read the result out (see announce.js). Until then
// the button can not get the focus, so a fast Enter does not skip the results.
export default function VoteResults({ texts, isShown, lateText, isLastDilemma, onRewind, onNext }) {
  const nextButtonRef = useRef(null);
  const readResults = useEffectEvent(() => {
    nextButtonRef.current.focus();
    const { sentence, details, comparison, credit } = texts;
    announce([sentence, details, comparison, credit].filter((text) => text !== null).join(" "));
  });
  useEffect(() => {
    if (isShown) {
      readResults();
    }
  }, [isShown]);

  return (
    <div
      className={`flex w-full flex-col items-center gap-2 short:gap-1.5 ${isShown ? "fade-up-parts" : "invisible"}`}
    >
      <div
        className={`${inQuestionRoom} flex flex-col items-center gap-2 max-sm:z-1 max-sm:justify-center max-sm:gap-0.5 sm:short:gap-1.5 short-wide:justify-end short-wide:gap-0.5`}
      >
        <p className="text-lg leading-tight font-bold text-balance sm:text-xl sm:leading-8 md:text-2xl short-wide:text-base short-wide:leading-snug short-wide:max-[52rem]:text-sm">
          {texts.sentence}
        </p>
        {/* One row on a wide screen. On a phone, the credit gets its own row, and -mx-3 lets the
        longest one run into the page padding, so it stays one row at 320px. */}
        <div className="flex flex-wrap items-baseline justify-center gap-x-3 text-sm text-balance text-muted">
          <p className={sameSpot}>
            <span className={lateText ? "invisible" : ""}>{texts.details}</span>
            {lateText && <span>{lateText}</span>}
          </p>
          {texts.comparison && <p className="font-semibold text-ink">{texts.comparison}</p>}
          {texts.credit && (
            <p className="-mx-3 w-[calc(100%+1.5rem)] shrink-0 text-xs max-[19rem]:mx-0 max-[19rem]:w-full sm:mx-0 sm:w-auto">
              {texts.credit}
            </p>
          )}
        </div>
      </div>
      <div className={nextRow}>
        <button type="button" className={rewindButton} onClick={onRewind}>
          <RewindIcon />
          <span>
            Rewind<span className="sr-only"> and pick again</span>
          </span>
        </button>
        <button ref={nextButtonRef} type="button" className={primaryButton} onClick={onNext}>
          {isLastDilemma ? "See your verdict" : "Next dilemma"}
          <ArrowRightIcon />
        </button>
      </div>
    </div>
  );
}
