// One of the two answers. Before the vote it is a button.
// After the vote it shows the share of players who picked it. The card has the same size all the
// time: before and after the vote, and for every dilemma.
import { formatPercent, isOverNinetyNinePercent, isUnderOnePercent } from "./percent.js";

// The round ends make the text look close to the sides, so the padding is 2px wider.
const pill = "rounded-full px-2.5 py-0.5 whitespace-nowrap";

// The rim of the card says what it is (toy.css): a part to press, the pick, or only a sign to read.
// The padding makes room for the painted rim, the result bar and the lower edge.
function getCardClass(isPicked, canPick) {
  const baseClass =
    "toy-board relative flex w-full items-center gap-1 overflow-hidden px-2.5 pt-[9.5px] pb-[20.5px] text-left max-[24.375rem]:px-2 sm:gap-4 sm:px-5 short:pt-[6.5px] short:pb-[15.5px] short-wide:gap-1.5 short-wide:px-2.5";
  if (isPicked) {
    return `${baseClass} toy-picked`;
  }
  if (!canPick) {
    return `${baseClass} toy-sign text-muted`;
  }
  return `${baseClass} toy-answer toy-press`;
}

// The short text for a share that is not a whole percent, or null.
function getShortPercent(result, totalVotes) {
  if (isUnderOnePercent(result.percent, result.votes)) {
    return "<1%";
  }
  if (isOverNinetyNinePercent(result.percent, result.votes, totalVotes)) {
    return ">99%";
  }
  return null;
}

// The share of players who picked this option. The card has no room for "less than 1%" or
// "more than 99%", so it shows "<1%" or ">99%". Screen readers get the words, because many do
// not read the "<" and ">" signs.
function ResultPercent({ result, totalVotes }) {
  const words = formatPercent(result.percent, result.votes, totalVotes);
  const shortText = getShortPercent(result, totalVotes);
  if (!shortText) {
    return words;
  }
  return (
    <>
      <span aria-hidden="true">{shortText}</span>
      <span className="sr-only">{words}</span>
    </>
  );
}

// iconSrc: a picture of the lever in this answer's position. isLastPick: the question is open again, and this was the
// player's pick.
// result: this option's votes and percent, or null before the vote. totalVotes: the votes of all
// options. isRewinding: the percent is gone, and the bar runs empty.
// onPointAt(optionId) runs when the mouse, a finger or the keyboard focus enters the card, and
// onPointAt(null) when it leaves, also when a touch becomes a scroll. The Play page uses it to show who is
// on this option's track.
// waitTextId: the id of the text on the page that says why the card takes no answer for a moment, or null.
// onPick also runs for a press then: the page knows what to do with it.
export default function OptionCard({
  label,
  iconSrc,
  option,
  isPicked,
  isLastPick,
  isLocked,
  waitTextId,
  result,
  totalVotes,
  isRewinding,
  onPick,
  onPointAt,
}) {
  // A locked card is aria-disabled, not disabled: a disabled button loses the keyboard focus, and
  // the focus would be on no element until the results show. So the card ignores the click itself.
  function handleClick() {
    if (isLocked) {
      return;
    }
    onPick(option.id);
  }

  const isPercentShown = result !== null && !isRewinding;
  const canPick = !isLocked && waitTextId === null;
  return (
    <button
      type="button"
      className={getCardClass(isPicked, canPick)}
      aria-disabled={!canPick}
      aria-describedby={waitTextId ?? undefined}
      onClick={handleClick}
      onPointerEnter={() => onPointAt(option.id)}
      onPointerLeave={() => onPointAt(null)}
      onFocus={() => onPointAt(option.id)}
      onBlur={() => onPointAt(null)}
    >
      {/* Under 390px wide, and next to the scene, the card has no room for the lever next to the
          answer and its percent. */}
      <img
        src={iconSrc}
        alt=""
        className="size-7 shrink-0 object-contain max-[24.375rem]:hidden sm:size-12 short-wide:hidden"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* On the picked card a pill takes the place of the side label: next to it, it would wrap to a second row
          on a phone. min-h-5 keeps room for the pill from the start. */}
        <span className="flex min-h-5 items-center text-xs font-bold tracking-widest text-muted uppercase">
          {isPicked && <span className={`${pill} bg-main text-on-main`}>Your pick</span>}
          {isLastPick && <span className={`${pill} bg-line`}>Last pick</span>}
          {!isPicked && !isLastPick && label}
        </span>

        {/* The percent has room for "100%" and ">99%" from the start, so the card does not change at
          the vote. "invisible" hides it from the eye and from screen readers until the result comes. */}
        <span className="flex items-baseline justify-between gap-1 sm:gap-2">
          <span className="min-w-0 text-base leading-snug font-semibold max-[24.375rem]:text-[0.9375rem] sm:text-xl short-wide:text-base">
            {option.text}
          </span>
          <span
            className={`min-w-[2.95em] shrink-0 text-right text-base font-extrabold tabular-nums max-[24.375rem]:text-[0.9375rem] sm:text-xl short-wide:text-base ${isPercentShown ? "" : "invisible"}`}
          >
            {isPercentShown ? <ResultPercent result={result} totalVotes={totalVotes} /> : "0%"}
          </span>
        </span>

        {/* Who is on this option's track. The scene shows them too, but small on a phone,
          and screen readers do not read the scene. One line, so every card has the same size:
          a long label is cut, but screen readers still read all of it. On a phone the words
          "On this track" are only for screen readers, so the label itself has the room. */}
        {option.trackLabel && (
          <span className="truncate text-sm leading-snug text-muted max-[19rem]:whitespace-normal">
            <span className="sr-only sm:not-sr-only short-wide:sr-only">On this track: </span>
            <span className="font-semibold">{option.trackLabel}</span>
          </span>
        )}
      </span>

      {/* The result bar lies in a groove along the bottom of the card. The card keeps room for it from
        the start, in pixels, so with a big browser font it does not cross the label. */}
      {result && (
        <span className="toy-groove absolute inset-x-2.5 bottom-[14px] h-[6px] sm:inset-x-5 short:bottom-[12px] short:h-[5px] short-wide:inset-x-2.5">
          <span
            className={`toy-bar ${isRewinding ? "bar-shrink" : "bar-grow"} block h-full ${isPicked ? "bg-main" : "bg-middle"}`}
            style={{ width: `${result.percent}%` }}
          />
        </span>
      )}
    </button>
  );
}
