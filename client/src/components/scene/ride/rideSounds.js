// Which sound comes when on the ride: the bell, his steps on the grass, the door, his landing in the tram, and the
// rails while a tram drives.
import { playSound } from "../../../sounds.js";
import { RAILS_FADE_SECONDS, startRails, stopRails } from "../sound/sceneSounds.js";
import { AWAY, BACK, getAwaySteps, getBackSteps, getRideTimes } from "./rideTimes.js";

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

// The sounds of the first part, with the old tram, and of the second one, with the new tram, each as a list of
// { at, play }, at in ms from the start of the part. playRide.js plays them on its own clock. hasRider: see
// getRideTimes. player: see rideTimes.js.
export function getAwaySounds(hasRider, player) {
  const rails = { at: getRideTimes(hasRider).away.backOut, play: startRails };
  if (!hasRider) {
    return [rails];
  }
  return [
    { at: AWAY.look, play: () => playSound("bell") },
    ...getStepSounds(getAwaySteps(player), 1, FAR_STEP),
    { at: AWAY.doorOpens, play: () => playSound("door") },
    { at: AWAY.inside, play: () => playSound("land") },
    rails,
  ];
}

export function getBackSounds(hasRider, player) {
  const railsEnd = { at: BACK.hop - RAILS_FADE_SECONDS * 1000, play: stopRideSounds };
  if (!hasRider) {
    return [railsEnd];
  }
  return [
    railsEnd,
    { at: BACK.doorOpens, play: () => playSound("door") },
    ...getStepSounds(getBackSteps(player), FAR_STEP, 1),
    { at: BACK.brake, play: () => playSound("skid") },
  ];
}
