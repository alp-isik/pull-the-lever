// The personal verdict at the end of the game: a title and a few lines about the player's own
// answers. It finds the answers by the key of each starter dilemma (server/src/db/dilemmas.json).
// A line needs its answers: when one is missing, the line is left out or says less.
// Plain JavaScript without React, so the tests can run it without a browser.

// The position of the picked option: 0 is "Leave it", 1 is "Pull it".
const LEAVE = 0;
const PULL = 1;

const MAX_LINES = 5;
// With fewer answers, "always" and "never" say too little about a player.
const MIN_ANSWERS_FOR_HABIT = 5;

// The two rounds of the same question, at the start and at the end.
const START_KEY = "classic";
const END_KEY = "classic-again";

// The answer that saves the bigger group, for each dilemma with more people on one track.
// The dog is not here: it is not a person.
const BIGGER_GROUP_ANSWERS = {
  classic: PULL,
  "workers-or-teenager": PULL,
  "helpers-or-scientist": PULL,
  "family-or-strangers": LEAVE,
  "influencers-or-worker": PULL,
  "nobody-knows": PULL,
  "one-begs": PULL,
  "strangers-or-mom": PULL,
  "mom-shouts": PULL,
  derail: PULL,
  "you-on-the-track": PULL,
  "classic-again": PULL,
};

// What stands on the side track against strangers. "Leave it" saves it.
const THINGS_AGAINST_STRANGERS = [
  { key: "strangers-or-dog", name: "your dog", strangers: "two strangers" },
  { key: "stranger-or-money", name: "a million dollars", strangers: "a stranger" },
  { key: "stranger-or-car", name: "your ex's car", strangers: "a stranger" },
  { key: "stranger-or-boss", name: "your boss", strangers: "a stranger" },
];

// Things named "a", "b" and "c" become "a, b and c".
function joinNames(things) {
  const names = things.map(({ name }) => name);
  if (names.length === 1) {
    return names[0];
  }
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function hasNeverPulled({ picks }) {
  return (
    picks.length >= MIN_ANSWERS_FOR_HABIT && picks.every((pick) => pick.pickedPosition === LEAVE)
  );
}

function hasAlwaysPulled({ picks }) {
  return (
    picks.length >= MIN_ANSWERS_FOR_HABIT && picks.every((pick) => pick.pickedPosition === PULL)
  );
}

function countBiggerGroupAnswers({ answers }) {
  const keys = Object.keys(BIGGER_GROUP_ANSWERS).filter((key) => answers.has(key));
  const saved = keys.filter((key) => answers.get(key) === BIGGER_GROUP_ANSWERS[key]);
  return { saved: saved.length, total: keys.length };
}

function hasAlwaysSavedBiggerGroup(player) {
  const { saved, total } = countBiggerGroupAnswers(player);
  return total >= MIN_ANSWERS_FOR_HABIT && saved === total;
}

// The player did not pull with mom on the side track, also not when she shouted "Pull it!".
function hasKeptMom({ answers }) {
  return answers.get("strangers-or-mom") === LEAVE && answers.get("mom-shouts") !== PULL;
}

// The player pulled with mom on the side track, also when she shouted "Pull it!".
function hasGivenUpMom({ answers }) {
  return answers.get("strangers-or-mom") === PULL && answers.get("mom-shouts") !== LEAVE;
}

// The player pulled for five people against one, at the start and at the end.
function hasPulledForFive({ answers }) {
  return answers.get(START_KEY) === PULL && answers.get(END_KEY) !== LEAVE;
}

// The first rule that fits gives the title.
const TITLES = [
  { title: "Hands off the lever", fits: hasNeverPulled },
  { title: "Full-time lever puller", fits: hasAlwaysPulled },
  { title: "Strictly by the numbers", fits: hasAlwaysSavedBiggerGroup },
  {
    title: "Does what mom says",
    fits: ({ answers }) =>
      answers.get("strangers-or-mom") === LEAVE && answers.get("mom-shouts") === PULL,
  },
  {
    title: "Open to offers",
    fits: ({ answers }) => answers.get("stranger-or-money") === LEAVE,
  },
  {
    title: "Takes one for the team",
    fits: ({ answers }) => answers.get("you-on-the-track") === PULL,
  },
  {
    title: "Family first",
    fits: (player) => hasKeptMom(player) && player.answers.get("grandma-or-baby") === PULL,
  },
  { title: "Mom's bodyguard", fits: hasKeptMom },
  { title: "Dog person", fits: ({ answers }) => answers.get("strangers-or-dog") === LEAVE },
  { title: "Still thinking about it", fits: hasChangedMind },
  // Never and always are ruled out above, so this player did both.
  { title: "Case by case", fits: ({ picks }) => picks.length >= MIN_ANSWERS_FOR_HABIT },
];

function describeHabit(player) {
  const count = player.picks.length;
  if (hasNeverPulled(player)) {
    return `${count} dilemmas, and the lever never moved.`;
  }
  if (hasAlwaysPulled(player)) {
    return `${count} dilemmas, ${count} pulls. The lever needs some oil.`;
  }
  return null;
}

function describeBiggerGroup(player) {
  if (!hasAlwaysSavedBiggerGroup(player)) {
    return null;
  }
  const { saved, total } = countBiggerGroupAnswers(player);
  return `You saved the bigger group of people every single time: ${saved} out of ${total}.`;
}

function describeMom(player) {
  const { answers } = player;
  const before = answers.get("strangers-or-mom");
  const afterShout = answers.get("mom-shouts");
  if (before === undefined) {
    if (afterShout === undefined) {
      return null;
    }
    return afterShout === PULL
      ? 'Your mom shouted "Pull it!", and you did as you were told.'
      : 'Your mom shouted "Pull it!", and you refused.';
  }
  if (before === LEAVE && afterShout === PULL) {
    return 'You kept your mom safe, until she shouted "Pull it!". Then you did as you were told.';
  }
  if (before === PULL && afterShout === LEAVE) {
    return 'You chose five strangers over your mom. Then she shouted "Pull it!", and you refused.';
  }

  // The shout changed nothing, or the player did not answer it.
  const isTwice = afterShout !== undefined;
  if (hasGivenUpMom(player)) {
    return `You chose five strangers over your mom${isTwice ? ", twice" : ""}. Maybe give her a call.`;
  }
  if (hasPulledForFive(player)) {
    const start = "You pull to save five people, but not when it costs you your mom.";
    return isTwice ? `${start} Not even when she shouts.` : start;
  }
  return `You chose your mom over five strangers${isTwice ? ", even when she told you to pull" : ""}.`;
}

function describeYourself(player) {
  const { answers } = player;
  const answer = answers.get("you-on-the-track");
  if (answer === undefined) {
    return null;
  }
  if (answer === PULL) {
    return hasKeptMom(player)
      ? "Five strangers can have your life, but not your mom's."
      : "You would give your own life for five strangers.";
  }
  if (hasGivenUpMom(player)) {
    return "Five strangers can have your mom, but not you.";
  }
  if (hasPulledForFive(player)) {
    return "One life for five is a fair trade, unless the one is you.";
  }
  return "With you on the side track, you left the lever alone. Fair enough.";
}

function describeGrandma({ answers }) {
  const oldLady = answers.get("old-lady-or-baby");
  const grandma = answers.get("grandma-or-baby");
  if (grandma === undefined) {
    return null;
  }
  if (oldLady === undefined) {
    return grandma === PULL
      ? "You chose your grandma over a baby."
      : "You chose a baby over your grandma. She will remember this.";
  }
  if (oldLady === LEAVE && grandma === PULL) {
    return "The baby won against an old lady, but not against your grandma.";
  }
  if (oldLady === PULL && grandma === LEAVE) {
    return "You saved an old lady you do not know, but not your own grandma. She will remember this.";
  }
  if (grandma === PULL) {
    return "The baby lost twice: to an old lady, and to your grandma.";
  }
  return "You chose the baby both times, even over your own grandma.";
}

// Two or more things, each against its own strangers, are just "strangers".
function describeStrangers(things) {
  return things.length === 1 ? things[0].strangers : "strangers";
}

function describeThings({ answers }) {
  const answered = THINGS_AGAINST_STRANGERS.filter(({ key }) => answers.has(key));
  if (answered.length === 0) {
    return null;
  }
  const saved = answered.filter(({ key }) => answers.get(key) === LEAVE);
  if (saved.length === 0) {
    return `You gave up ${joinNames(answered)} to save ${describeStrangers(answered)}.`;
  }

  const start = `You chose ${joinNames(saved)} over ${describeStrangers(saved)}.`;
  if (answers.get("stranger-or-boss") === PULL) {
    return `${start} Your boss was not so lucky.`;
  }
  if (saved.length === 1 && saved[0].key === "stranger-or-boss") {
    return `${start} Time to ask for a raise.`;
  }
  return start;
}

function hasChangedMind({ answers }) {
  if (!answers.has(START_KEY) || !answers.has(END_KEY)) {
    return false;
  }
  return answers.get(START_KEY) !== answers.get(END_KEY);
}

function describeChangedMind(player) {
  if (!hasChangedMind(player)) {
    return null;
  }
  return "The first dilemma came back at the end, and you changed your mind.";
}

function describeThreeOrThree({ answers }) {
  if (answers.get("three-or-three") !== PULL) {
    return null;
  }
  return "Three strangers or three strangers, and you still pulled. Just to see if it works?";
}

function describeSameAnswer({ answers }) {
  if (!answers.has(START_KEY) || answers.get(START_KEY) !== answers.get(END_KEY)) {
    return null;
  }
  return "The first dilemma came back at the end, and your answer was the same.";
}

// The lines of a player who never pulled. They say what happened without the player, because "You chose
// your dog" is not true for somebody who did nothing in every dilemma.

function describeMomIgnored({ answers }) {
  if (answers.has("mom-shouts")) {
    return 'Your mom shouted "Pull it!". You still did nothing.';
  }
  if (answers.has("strangers-or-mom")) {
    return "Your mom is fine, and you did not lift a finger.";
  }
  return null;
}

function describeYourselfSpared({ answers }) {
  if (!answers.has("you-on-the-track")) {
    return null;
  }
  return "With you on the side track, doing nothing was suddenly a very good plan.";
}

function describeGrandmaLeft({ answers }) {
  if (!answers.has("grandma-or-baby")) {
    return null;
  }
  return "Your grandma was on the main track. You stood next to the lever and watched.";
}

function describeThingsSpared({ answers }) {
  const spared = THINGS_AGAINST_STRANGERS.filter(({ key }) => answers.has(key));
  if (spared.length === 0) {
    return null;
  }
  return `Nothing happened to ${joinNames(spared)}. You cannot take the credit.`;
}

function describeThreeOrThreeLeft({ answers }) {
  if (!answers.has("three-or-three")) {
    return null;
  }
  return "Three strangers or three strangers: the one time that nobody can blame you.";
}

// In both lists the most telling lines come first. Only the first MAX_LINES that fit the player show.
const NEVER_PULLED_LINES = [
  describeHabit,
  describeMomIgnored,
  describeYourselfSpared,
  describeGrandmaLeft,
  describeThingsSpared,
  describeThreeOrThreeLeft,
  describeSameAnswer,
];

const LINES = [
  describeHabit,
  describeBiggerGroup,
  describeMom,
  describeYourself,
  describeGrandma,
  describeThings,
  describeChangedMind,
  describeThreeOrThree,
  describeSameAnswer,
];

// picks: the player's answers from the summary, each with key (null for a dilemma from the admin
// form) and pickedPosition.
// Return { title, lines }. title is null when no rule fits, and lines can be empty.
export function getVerdict(picks) {
  const answers = new Map(
    picks.filter((pick) => pick.key !== null).map((pick) => [pick.key, pick.pickedPosition]),
  );
  const player = { picks, answers };
  const rule = TITLES.find(({ fits }) => fits(player));
  const lines = hasNeverPulled(player) ? NEVER_PULLED_LINES : LINES;
  return {
    title: rule ? rule.title : null,
    lines: lines
      .map((describe) => describe(player))
      .filter((line) => line !== null)
      .slice(0, MAX_LINES),
  };
}

// The position of the player's pick in a dilemma from the dilemma list, or null without a pick.
function findPickedPosition(dilemma) {
  const option = dilemma?.options.find(({ id }) => id === dilemma.pickedOptionId);
  return option ? option.position : null;
}

// After the vote on the last starter dilemma, the first one again: does the player still give the
// same answer? null for every other dilemma, and when the first one has no answer.
// dilemmas: the list from the server, with the player's picks.
export function compareWithStart(dilemmas, dilemmaId) {
  const end = dilemmas.find(({ id }) => id === dilemmaId);
  if (end?.key !== END_KEY) {
    return null;
  }
  const startPosition = findPickedPosition(dilemmas.find(({ key }) => key === START_KEY));
  const endPosition = findPickedPosition(end);
  if (startPosition === null || endPosition === null) {
    return null;
  }
  return startPosition === endPosition ? "Same answer as at the start." : "You changed your mind.";
}
