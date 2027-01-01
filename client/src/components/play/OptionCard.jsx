// One of the two answers. Before the vote it is a button.
// After the vote it shows the share of players who picked it. The card has the same size all the
// time: before and after the vote, and for every dilemma.
import { formatPercent, isOverNinetyNinePercent, isUnderOnePercent } from "./percent.js";
import { describeTrack } from "./trackWords.js";

// The round ends make the text look close to the sides, so the padding is 2px wider.
// The @ sizes here ask how many letters fit in the row of the two cards (AnswerCards.jsx), so they also count when a
// person makes only the text bigger. A width of the screen does not.
const pill =
  "rounded-full px-2.5 py-0.5 whitespace-nowrap @max-[17rem]:px-1.5 @max-[17rem]:tracking-normal";

// The rim of the card says what it is (toy.css): a part to press, the pick, or only a sign to read.
// The padding makes room for the painted rim, the result bar and the lower edge. A long press selects no text and opens
// no menu of the phone.
function getCardClass(isPicked, canPick) {
  const baseClass =
    "toy-board relative flex w-full select-none [-webkit-touch-callout:none] items-center gap-1 overflow-hidden px-2.5 pt-[9.5px] pb-[20.5px] text-left @max-[22.375rem]:px-2 sm:gap-4 sm:px-5 short:pt-[6.5px] short:pb-[15.5px] short-wide:gap-1.5 short-wide:px-2.5";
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

// On a phone the verb has a row of its own (see the small row of the card), and only screen readers get it here.
function TrackLine({ verb, target }) {
  return (
    <span className="truncate text-sm leading-snug text-muted max-sm:order-2 short-wide:order-2 @max-[17rem]:whitespace-normal">
      <span className="sr-only sm:not-sr-only short-wide:sr-only">{verb} </span>
      <span className="font-semibold">{target}</span>
    </span>
  );
}

// iconSrc: a picture of the lever in this answer's position. isLastPick: the question is open again, and this was the
// player's pick.
// result: this option's votes and percent, or null before the vote. totalVotes: the votes of all
// options. isRewinding: the percent is gone, and the bar runs empty.
// onPointAt(optionId) runs when the mouse, a finger or the keyboard focus enters the card, and
// onPointAt(null) when it leaves, also when a touch becomes a scroll. The Play page uses it to show who is
// on this option's track.
export default function OptionCard({
  label,
  iconSrc,
  option,
  isPicked,
  isLastPick,
  isLocked,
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

  const { verb, target } = describeTrack(option.trackLabel);
  const isPercentShown = result !== null && !isRewinding;
  return (
    <button
      type="button"
      className={getCardClass(isPicked, !isLocked)}
      aria-disabled={isLocked}
      onClick={handleClick}
      onPointerEnter={() => onPointAt(option.id)}
      onPointerLeave={() => onPointAt(null)}
      onFocus={() => onPointAt(option.id)}
      onBlur={() => onPointAt(null)}
    >
      {/* On a phone under 390px wide, with big text, and next to the scene, the card has no room for the lever next to
          the answer and its percent. */}
      <img
        src={iconSrc}
        alt=""
        className="size-7 shrink-0 object-contain @max-[22.375rem]:hidden sm:size-12 short-wide:hidden"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* The small row: the side label, and on a phone the verb of the line about the track, right over it. On the
          picked card a pill takes its place: next to it, it would wrap to a second row on a phone. min-h-5 keeps room
          for the pill from the start. */}
        <span className="flex min-h-5 items-center text-xs font-bold tracking-widest text-muted uppercase max-sm:order-1 short-wide:order-1">
          {isPicked && <span className={`${pill} bg-main text-on-main`}>Your pick</span>}
          {isLastPick && <span className={`${pill} bg-line`}>Last pick</span>}
          {!isPicked && !isLastPick && (
            <>
              <span className="sr-only sm:not-sr-only short-wide:sr-only">{label}</span>
              <span
                aria-hidden="true"
                className="hidden leading-snug whitespace-nowrap font-normal tracking-normal @max-[17rem]:text-[max(0.625rem,12px)] @max-[17rem]:tracking-tight normal-case max-sm:inline short-wide:inline"
              >
                {verb}
              </span>
            </>
          )}
        </span>

        {/* The percent has room for "100%" and ">99%" from the start, so the card does not change at
          the vote. "invisible" hides it from the eye and from screen readers until the result comes. */}
        <span className="flex items-baseline justify-between gap-1 sm:gap-2">
          <span className="min-w-0 text-base leading-snug font-semibold @max-[22.375rem]:text-[0.9375rem] @max-[14rem]:text-[0.8125rem] sm:text-xl short-wide:text-base">
            {option.text}
          </span>
          <span
            className={`min-w-[2.95em] shrink-0 text-right text-base font-extrabold tabular-nums @max-[22.375rem]:text-[0.9375rem] @max-[14rem]:text-[0.8125rem] sm:text-xl short-wide:text-base ${isPercentShown ? "" : "invisible"}`}
          >
            {isPercentShown ? <ResultPercent result={result} totalVotes={totalVotes} /> : "0%"}
          </span>
        </span>

        {/* What this answer does to who is on its track. The scene shows them too, but small on a phone,
          and screen readers do not read the scene. One line, so every card has the same size:
          a long label is cut, but screen readers still read all of it. Big text may take a second line. */}
        <TrackLine verb={verb} target={target} />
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
