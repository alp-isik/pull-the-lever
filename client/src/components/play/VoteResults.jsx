// What shows under the answers after a vote: the result in words, and the button to the next dilemma.
import { primaryButton } from "../../styles/classes.js";
import { ArrowRightIcon } from "../icons.jsx";

// texts: from describeResults in voteTexts.js. isShown: false until the tram hits. Until then the
// block is invisible, but takes its room.
export default function VoteResults({ texts, isShown, isLastDilemma, nextButtonRef, onNext }) {
  return (
    <div
      className={`flex flex-col items-center gap-2 short:gap-1.5 ${isShown ? "fade-up" : "invisible"}`}
    >
      <p className="text-lg leading-snug font-bold text-balance sm:text-2xl sm:leading-8 short-wide:text-base short-wide:leading-snug short-wide:max-[52rem]:text-sm">
        {texts.sentence}
      </p>
      {/* One row on a wide screen. On a phone, the credit gets its own row, and -mx-3 lets the
        longest one run into the page padding, so it stays one row at 320px. */}
      <div className="flex flex-wrap items-baseline justify-center gap-x-3 text-sm text-balance text-muted">
        <p>{texts.details}</p>
        {texts.comparison && <p className="font-semibold text-ink">{texts.comparison}</p>}
        {texts.credit && (
          <p className="-mx-3 w-[calc(100%+1.5rem)] shrink-0 text-xs max-[19rem]:mx-0 max-[19rem]:w-full sm:mx-0 sm:w-auto">
            {texts.credit}
          </p>
        )}
      </div>
      <button ref={nextButtonRef} type="button" className={primaryButton} onClick={onNext}>
        {isLastDilemma ? "See your results" : "Next dilemma"}
        <ArrowRightIcon />
      </button>
    </div>
  );
}
