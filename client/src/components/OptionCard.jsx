// One of the two answers. Before the vote it is a button.
// After the vote it shows the share of players who picked it. The card has the same size all the
// time: before and after the vote, and for every dilemma.
import { formatPercent, isOverNinetyNinePercent, isUnderOnePercent } from "../percent.js";

// The keyboard focus stays on the card after the vote, so every card has the focus outline.
function getCardClass(isPicked, isLocked) {
  const baseClass =
    "group relative flex w-full items-center gap-1.5 overflow-hidden rounded-2xl border-2 px-2.5 py-3 text-left max-[24.375rem]:gap-1 max-[24.375rem]:px-2 sm:gap-4 sm:px-5 short:py-2 short-wide:gap-1.5 short-wide:px-2.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  if (isPicked) {
    return `${baseClass} border-ink bg-card shadow-[4px_4px_0_var(--color-ink)]`;
  }
  if (isLocked) {
    return `${baseClass} border-line bg-card/60 text-muted`;
  }
  return `${baseClass} cursor-pointer border-ink bg-card motion-safe:hover:-translate-y-1 hover:shadow-[4px_4px_0_var(--color-ink)]`;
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

// iconSrc: a picture of the lever in this answer's position.
// result: this option's votes and percent, or null before the vote. totalVotes: the votes of all
// options. onPointAt(optionId) runs when the mouse, a finger or the keyboard focus enters the card,
// and onPointAt(null) when it leaves, also when a touch becomes a scroll. The Play page uses it to
// show who is on this option's track.
export default function OptionCard({
  label,
  iconSrc,
  option,
  isPicked,
  isLocked,
  result,
  totalVotes,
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

  return (
    <button
      type="button"
      className={getCardClass(isPicked, isLocked)}
      aria-disabled={isLocked}
      onClick={handleClick}
      onPointerEnter={() => onPointAt(option.id)}
      onPointerLeave={() => onPointAt(null)}
      onFocus={() => onPointAt(option.id)}
      onBlur={() => onPointAt(null)}
    >
      {/* Under 390px wide, the card has no room for the lever next to the answer and its percent. */}
      <img
        src={iconSrc}
        alt=""
        className="size-7 shrink-0 object-contain max-[24.375rem]:hidden sm:size-12 short-wide:size-7"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {/* On the picked card the "Your pick" pill takes the place of the side label: next to it,
          it would wrap to a second row on a phone. min-h-5 keeps room for the pill from the start. */}
        <span className="flex min-h-5 items-center text-xs font-bold tracking-widest text-muted uppercase">
          {isPicked ? (
            // 20px tall: 8 + 10 × (1 − π/4) = 10 (px-2.5). See the pill note in styles.js.
            <span className="rounded-full bg-accent px-2.5 py-0.5 whitespace-nowrap text-on-accent">
              Your pick
            </span>
          ) : (
            label
          )}
        </span>

        {/* The percent has room for "100%" and ">99%" from the start, so the card does not change at
          the vote. "invisible" hides it from the eye and from screen readers until the result comes. */}
        <span className="flex items-baseline justify-between gap-2 max-[24.375rem]:gap-1">
          <span className="min-w-0 text-base leading-snug font-semibold max-[24.375rem]:text-[0.9375rem] sm:text-xl short-wide:text-base">
            {option.text}
          </span>
          <span
            className={`min-w-[2.95em] shrink-0 text-right text-base font-extrabold tabular-nums max-[24.375rem]:text-[0.9375rem] sm:text-xl short-wide:text-base ${result ? "" : "invisible"}`}
          >
            {result ? <ResultPercent result={result} totalVotes={totalVotes} /> : "0%"}
          </span>
        </span>

        {/* Who is on this option's track. The scene shows them too, but small on a phone,
          and screen readers do not read the scene. One line, so every card has the same size:
          a long label is cut, but screen readers still read all of it. On a phone the words
          "On this track" are only for screen readers, so the label itself has the room. */}
        {option.trackLabel && (
          <span className="truncate text-sm leading-snug text-muted">
            <span className="sr-only sm:not-sr-only short-wide:sr-only">On this track: </span>
            <span className="font-semibold">{option.trackLabel}</span>
          </span>
        )}
      </span>

      {/* The result bar runs along the bottom edge of the card, so it takes no room. */}
      {result && (
        <span className="absolute inset-x-0 bottom-0 h-1.5 bg-line">
          <span
            className={`bar-grow block h-full ${isPicked ? "bg-accent" : "bg-muted"}`}
            style={{ width: `${result.percent}%` }}
          />
        </span>
      )}
    </button>
  );
}
