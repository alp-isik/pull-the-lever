// What an answer does to its track, as the start of a line and its rest: "Kills" and "5 people". The words come from the
// label of the track, so a new dilemma needs no text here.
import { getCast, isThing } from "../scene/cast/cast.js";
import { startSmall } from "../words.js";

// Somebody who says something, as in the question of the robot who looks like a human.
const SPOKEN = /^".*"$/;

// "1 car", "Your ex's car", "The car": the label says which one it is.
const SAYS_WHICH = /^(\d+|an?|the|my|your|his|her|their)\b/i;

export function describeTrack(label) {
  if (SPOKEN.test(label)) {
    return { verb: "Kills whoever says", target: label };
  }
  const target = startSmall(label);
  const [name] = getCast("top", label, 1);
  if (!isThing(name)) {
    return { verb: "Kills", target };
  }
  return { verb: "Wrecks", target: SAYS_WHICH.test(label) ? target : `the ${target}` };
}
