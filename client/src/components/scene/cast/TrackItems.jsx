import { KINDS } from "./kinds.js";

// The people and things of one round on one track. lineup: see lineup.js.
// state: "waiting" in the current round, or the end of a round: "left" (not hit) or "dead".
// face: the face the dolls show now. After the vote, drive.js changes the ones that are left.
// firstFace: the one they have at the start of the round.
// isPleading: they are not in danger now, but they beg or shout (acts.js), so they wriggle without a rest.
export default function TrackItems({
  side,
  lineup,
  state,
  face,
  firstFace = "calm",
  isPleading = false,
  shadowFill,
}) {
  const items = lineup.items.map((item) => {
    const { Component } = KINDS[item.kind];
    return (
      <g
        key={`${item.name}-${item.index}`}
        className="scene-item"
        data-side={side}
        data-index={item.index}
      >
        <Component
          item={item}
          state={state}
          firstFace={firstFace}
          leftFace={face}
          shadowFill={shadowFill}
        />
      </g>
    );
  });
  // A hit doll flies past the dolls after it. On the main track it flies behind them, and on the
  // lower track in front of them, so there the first doll is drawn last.
  if (side === "bottom") {
    items.reverse();
  }
  return (
    <g
      className={`scene-dolls ${isPleading ? "is-pleading" : ""}`}
      data-side={side}
      data-face={face}
    >
      {items}
    </g>
  );
}
