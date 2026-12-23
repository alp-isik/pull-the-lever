// Which sound comes when on the ride: the bell, his steps on the grass, the door, his landing in the tram, and the
// rails while a tram drives.
import { playSound } from "../../../sounds.js";
import { RAILS_FADE_SECONDS, startRails, stopRails } from "../sound/sceneSounds.js";
import { BACK, getRideTimes } from "./rideTimes.js";

// The steps get softer on the way to the tram, and louder on the way back.
const FAR_STEP = 0.55;

// One for each shoe that lands.
function getStepSounds(steps, startLoudness, endLoudness) {
  return steps.map(({ lands }, step) => {
    const loudness = startLoudness + ((endLoudness - startLoudness) * step) / (steps.length - 1);
    return { at: lands, play: () => playSound("step", { loudness }) };
  });
}

// The rails are the only sound of it that goes on by itself.
export function stopRideSounds() {
  stopRails(RAILS_FADE_SECONDS);
}

// What he does himself on a run (rideTimes.js), as a list of { at, play }, at in ms from the start of it.
const getRunAwaySounds = ({ times, steps }) => [
  ...getStepSounds(steps, 1, FAR_STEP),
  { at: times.doorOpens, play: () => playSound("door") },
  { at: times.inside, play: () => playSound("land") },
];
const getRunBackSounds = ({ times, steps }) => [
  { at: times.doorOpens, play: () => playSound("door") },
  ...getStepSounds(steps, FAR_STEP, 1),
  { at: times.brake, play: () => playSound("skid") },
];

// These two still count when they come late (clock.js).
const getRailsStart = (leavesAt) => ({ at: leavesAt, play: startRails, goesOn: true });
const getRailsEnd = (standsAt) => ({
  at: standsAt - RAILS_FADE_SECONDS * 1000,
  play: stopRideSounds,
  goesOn: true,
});

// The sounds of the first part of the ride to the next city, with the old tram, and of the second one, with the new
// tram. hasRider: see getRideTimes. run: his run in this part.
export function getAwaySounds(hasRider, run) {
  const rails = getRailsStart(getRideTimes(hasRider).away.backOut);
  if (!hasRider) {
    return [rails];
  }
  return [{ at: 0, play: () => playSound("bell") }, ...getRunAwaySounds(run), rails];
}

export function getBackSounds(hasRider, run) {
  const railsEnd = getRailsEnd(BACK.hop);
  if (!hasRider) {
    return [railsEnd];
  }
  return [railsEnd, ...getRunBackSounds(run)];
}

// How he gets on the tram after a vote (boardPlan.js). The drive has its own sounds.
export const getBoardSounds = getRunAwaySounds;

// The drive to the next question. rideOn: from getRideOn. stands: when the wheels stand.
export function getRideOnSounds({ run, runAt }, stands) {
  return [
    getRailsStart(0),
    getRailsEnd(stands),
    ...getRunBackSounds(run).map(({ at, play }) => ({ at: at + runAt, play })),
  ];
}
