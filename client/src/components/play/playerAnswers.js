// What a player did in the whole game, such as "never pulled" or "kept mom", from the answers. The titles
// (verdict.js) and the lines (verdictLines.js) of the verdict ask these questions.
// Each function gets the player as { picks, answers }. picks: as in the summary. answers: a Map of the key of a starter
// dilemma (server/src/db/dilemmas.json) to the position of the pick.

// The position of the picked option: 0 is "Leave it", 1 is "Pull it".
export const LEAVE = 0;
export const PULL = 1;

// With fewer answers, "always" and "never" say too little about a player.
export const MIN_ANSWERS_FOR_HABIT = 5;

// The two rounds of the same question, at the start and near the end.
export const START_KEY = "classic";
export const END_KEY = "classic-again";

// The answer that saves the bigger group, for each dilemma with more people on one track.
// The dogs are not here: they are not people.
const BIGGER_GROUP_ANSWERS = {
  classic: PULL,
  "strangers-or-mom": PULL,
  "mom-shouts": PULL,
  derail: PULL,
  "you-on-the-track": PULL,
  "classic-again": PULL,
};

// What stands on the side track against strangers. "Leave it" saves it.
export const THINGS_AGAINST_STRANGERS = [
  { key: "strangers-or-dog", name: "your dog", strangers: "two strangers" },
  { key: "stranger-or-money", name: "a million dollars", strangers: "a stranger" },
  { key: "stranger-or-car", name: "your ex's car", strangers: "a stranger" },
];

// The robber is on the main track, so "Leave it" saves the boss.
export const BOSS_KEY = "robber-or-boss";

export function hasNeverPulled({ picks }) {
  return (
    picks.length >= MIN_ANSWERS_FOR_HABIT && picks.every((pick) => pick.pickedPosition === LEAVE)
  );
}

export function hasAlwaysPulled({ picks }) {
  return (
    picks.length >= MIN_ANSWERS_FOR_HABIT && picks.every((pick) => pick.pickedPosition === PULL)
  );
}

export function countBiggerGroupAnswers({ answers }) {
  const keys = Object.keys(BIGGER_GROUP_ANSWERS).filter((key) => answers.has(key));
  const saved = keys.filter((key) => answers.get(key) === BIGGER_GROUP_ANSWERS[key]);
  return { saved: saved.length, total: keys.length };
}

export function hasAlwaysSavedBiggerGroup(player) {
  const { saved, total } = countBiggerGroupAnswers(player);
  return total >= MIN_ANSWERS_FOR_HABIT && saved === total;
}

// The player did not pull with mom on the side track, also not when she shouted "Pull it!".
export function hasKeptMom({ answers }) {
  return answers.get("strangers-or-mom") === LEAVE && answers.get("mom-shouts") !== PULL;
}

// The player pulled with mom on the side track, also when she shouted "Pull it!".
export function hasGivenUpMom({ answers }) {
  return answers.get("strangers-or-mom") === PULL && answers.get("mom-shouts") !== LEAVE;
}

// The player pulled for five people against one, both times.
export function hasPulledForFive({ answers }) {
  return answers.get(START_KEY) === PULL && answers.get(END_KEY) !== LEAVE;
}

export function hasGivenUpEverything({ answers }) {
  return (
    answers.get("stranger-or-money") === PULL &&
    THINGS_AGAINST_STRANGERS.every(({ key }) => answers.get(key) !== LEAVE)
  );
}

// The homeless man lives and not the CEO, the robber lives and not the boss.
export function hasTakenFromTheRich({ answers }) {
  return answers.get("homeless-or-ceo") === PULL && answers.get(BOSS_KEY) === PULL;
}

export function hasSavedTheRich({ answers }) {
  return answers.get("homeless-or-ceo") === LEAVE && answers.get(BOSS_KEY) === LEAVE;
}

// No child was hit.
export function hasSavedEveryKid({ answers }) {
  return (
    answers.get("old-lady-or-baby") === LEAVE &&
    answers.get("grandma-or-baby") === LEAVE &&
    answers.get("firefighter-or-kid") === LEAVE
  );
}

export function hasSavedEveryRobot({ answers }) {
  return ["stranger-or-robot-mom", "hunters-or-robot", "who-is-human"].every(
    (key) => answers.get(key) === LEAVE,
  );
}

// The two rounds of the same question got two answers.
export function hasChangedMind({ answers }) {
  if (!answers.has(START_KEY) || !answers.has(END_KEY)) {
    return false;
  }
  return answers.get(START_KEY) !== answers.get(END_KEY);
}
