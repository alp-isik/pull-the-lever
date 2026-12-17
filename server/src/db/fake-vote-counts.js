// How many fake votes each option of a dilemma gets (npm run seed:votes).
// The first dilemma gets the most votes, because more players start a game than finish it.
const FIRST_DILEMMA_VOTES = 1500;
const LAST_DILEMMA_VOTES = 300;
// Each total lies up to 10% above or below its place on the line from first to last.
const TOTAL_NOISE = 0.1;
// Each share lies up to 4 points above or below its target, so a new run gives new numbers.
const SHARE_NOISE_POINTS = 4;

// A number from -1 to 1.
function randomSign(random) {
  return random() * 2 - 1;
}

// pullTheLeverPercent: the target share of "Pull the lever" votes, 0 to 100.
// index: the dilemma's place in play order, from 0. random: Math.random, or a fixed one in tests.
export function pickFakeVoteCounts(pullTheLeverPercent, index, dilemmaCount, random = Math.random) {
  const progress = dilemmaCount > 1 ? index / (dilemmaCount - 1) : 0;
  const plannedTotal = FIRST_DILEMMA_VOTES - (FIRST_DILEMMA_VOTES - LAST_DILEMMA_VOTES) * progress;
  const total = Math.round(plannedTotal * (1 + TOTAL_NOISE * randomSign(random)));

  // Stay within 0 to 100, also for a target near either end.
  const noisyPercent = pullTheLeverPercent + SHARE_NOISE_POINTS * randomSign(random);
  const pullPercent = Math.min(100, Math.max(0, noisyPercent));
  const pullTheLever = Math.round((total * pullPercent) / 100);
  return { doNothing: total - pullTheLever, pullTheLever };
}
