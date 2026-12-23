// The line over a question: which dilemma it is, with the arrows to the one before and back towards the open one.
// An arrow that is not there keeps its room, so the line stays in its place.
import { lineArrow } from "../../styles/classes.js";
import { ArrowLeftIcon, ArrowRightIcon } from "../icons.jsx";

// The button is aria-disabled, not disabled, so it does not lose the keyboard focus.
function LineArrow({ label, isLocked, onPress, children }) {
  return (
    <button
      type="button"
      className={lineArrow}
      aria-label={label}
      title={label}
      aria-disabled={isLocked}
      onClick={isLocked ? undefined : onPress}
    >
      {children}
    </button>
  );
}

// number: of this dilemma, from 1. friendGame: from describeGameAgainstFriend, or null.
// onBack, onForward: null where there is no way. isLocked: no arrow works for a moment, such as during a drive.
export default function DilemmaLine({ number, total, friendGame, onBack, onForward, isLocked }) {
  // Next to the arrows, a phone has no room for the whole line about the friend, and a very big browser font none for
  // the first word.
  const wideOnly = friendGame ? "max-sm:sr-only short-wide:sr-only" : "max-[19rem]:sr-only";
  return (
    <div className="relative z-2 flex items-center justify-center text-sm font-semibold text-muted max-sm:-order-2">
      <span className="flex h-5 w-[44px] shrink-0">
        {onBack && (
          <LineArrow label={`Back to dilemma ${number - 1}`} isLocked={isLocked} onPress={onBack}>
            <ArrowLeftIcon />
          </LineArrow>
        )}
      </span>
      <p className="min-w-32 text-center whitespace-nowrap tabular-nums max-[19rem]:min-w-0 max-[19rem]:whitespace-normal">
        <span className={wideOnly}>Dilemma </span>
        {number} of {total}
        {friendGame && (
          <>
            {" · "}
            {friendGame.title}
            <span className={wideOnly}>: {friendGame.toGo}</span>
          </>
        )}
      </p>
      <span className="flex h-5 w-[44px] shrink-0">
        {onForward && (
          <LineArrow label={`On to dilemma ${number + 1}`} isLocked={isLocked} onPress={onForward}>
            <ArrowRightIcon />
          </LineArrow>
        )}
      </span>
    </div>
  );
}
