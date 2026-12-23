// The two answers next to each other, "Leave it" on the left.
import { getSprite } from "../scene/pictures/sprites.js";
import OptionCard from "./OptionCard.jsx";
import { findOptionOnSide, LEVER_ICONS, SIDE_LABELS, SIDES } from "./sides.js";
import { findOptionResult } from "./voteTexts.js";

// options: of the dilemma. pickedOptionId: null before the vote. lastPickId: the pick of an earlier time, when the
// question is open again, or null. results: null until the tram hits.
// isRewinding: the drive runs back, and the results go.
// canPreload: the pictures that a card needs after the vote may load now (toy.css: toy-after-vote).
// waitTextId: the id of the text that says why no answer counts now, or null when it does.
// onPick, onPointAt: see OptionCard.jsx.
export default function AnswerCards({
  options,
  pickedOptionId,
  lastPickId,
  results,
  isRewinding,
  canPreload,
  waitTextId = null,
  onPick,
  onPointAt,
}) {
  return (
    <div
      className={`${canPreload ? "toy-after-vote" : ""} grid grid-cols-2 gap-3 max-[19rem]:grid-cols-1 sm:gap-6`}
    >
      {SIDES.map((side) => {
        const option = findOptionOnSide(options, side);
        return (
          <OptionCard
            key={option.id}
            label={SIDE_LABELS[side]}
            iconSrc={getSprite(LEVER_ICONS[side]).href}
            option={option}
            isPicked={option.id === pickedOptionId}
            isLastPick={option.id === lastPickId}
            isLocked={pickedOptionId !== null}
            waitTextId={waitTextId}
            result={findOptionResult(results, option.id)}
            totalVotes={results?.totalVotes}
            isRewinding={isRewinding}
            onPick={onPick}
            onPointAt={onPointAt}
          />
        );
      })}
    </div>
  );
}
