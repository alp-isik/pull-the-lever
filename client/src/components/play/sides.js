// The two sides of a dilemma: each option has a track, a label and a lever icon.
import { getResultsDelaySeconds } from "../scene/motion/timing.js";

// An option's position says its track: 0 is the top track, 1 the bottom track.
// The top track is the main one: it goes straight on, where the tram goes if nobody acts.
export const SIDES = ["top", "bottom"];
export const SIDE_LABELS = { top: "Main", bottom: "Side" };
// Each answer card shows the lever in the position of its answer.
export const LEVER_ICONS = { top: "lever/leave", bottom: "lever/pull" };

export function findOptionOnSide(options, side) {
  return options.find((option) => SIDES[option.position] === side);
}

function toStake(option) {
  return { label: option.trackLabel, people: option.peopleOnTrack };
}

// What stands on each track, in the shape PaintedScene uses.
export function getStakes(options) {
  return {
    top: toStake(findOptionOnSide(options, "top")),
    bottom: toStake(findOptionOnSide(options, "bottom")),
  };
}

// The track of an option: "top", "bottom", or null when no option is given.
export function getSide(options, optionId) {
  const option = options.find((option) => option.id === optionId);
  if (!option) {
    return null;
  }
  return SIDES[option.position];
}

// How long the results wait for the first hit, in seconds. It depends on what stands on the tracks, and on whether the
// player gets on the tram first (isBoarding).
export function getResultsDelay(options, isBoarding) {
  return getResultsDelaySeconds(getStakes(options), isBoarding);
}
