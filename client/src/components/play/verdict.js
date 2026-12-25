// The personal verdict at the end of the game: a title and a few lines about the player's own
// answers. It finds the answers by the key of each starter dilemma (server/src/db/dilemmas.json).
// A line needs its answers: when one is missing, the line is left out or says less.
// Plain JavaScript without React, so the tests can run it without a browser.
import { joinWords } from "../words.js";

// The position of the picked option: 0 is "Leave it", 1 is "Pull it".
const LEAVE = 0;
const PULL = 1;

const MAX_LINES = 5;
// With fewer answers, "always" and "never" say too little about a player.
const MIN_ANSWERS_FOR_HABIT = 5;

// The two rounds of the same question, at the start and near the end.
const START_KEY = "classic";
const END_KEY = "classic-again";

// The answer that saves the bigger group, for each dilemma with more people on one track.
// The dogs are not here: they are not people.
const BIGGER_GROUP_ANSWERS = {
  classic: PULL,
  "workers-or-teenager": PULL,
  "family-or-strangers": LEAVE,
  "one-begs": PULL,
  "strangers-or-mom": PULL,
  "mom-shouts": PULL,
  derail: PULL,
  "you-on-the-track": PULL,
  "classic-again": PULL,
};

// What stands on the side track against strangers. "Leave it" saves it.
// describeMore: a line that tells more about it, for some players. They get only that one.
const THINGS_AGAINST_STRANGERS = [
  {
    key: "strangers-or-dog",
    name: "your dog",
    strangers: "two strangers",
    describeMore: describeDogs,
  },
  { key: "stranger-or-money", name: "a million dollars", strangers: "a stranger" },
  {
    key: "stranger-or-car",
    name: "your ex's car",
    strangers: "a stranger",
    describeMore: describeEx,
  },
];

// The robber is on the main track, so "Leave it" saves the boss.
const BOSS_KEY = "robber-or-boss";

// Things named "a", "b" and "c" become "a, b and c".
function joinNames(things) {
  return joinWords(things.map(({ name }) => name));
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

// The player pulled for five people against one, both times.
function hasPulledForFive({ answers }) {
  return answers.get(START_KEY) === PULL && answers.get(END_KEY) !== LEAVE;
}

function hasGivenUpEverything({ answers }) {
  return (
    answers.get("stranger-or-money") === PULL &&
    THINGS_AGAINST_STRANGERS.every(({ key }) => answers.get(key) !== LEAVE)
  );
}

// The homeless man lives and not the CEO, the robber lives and not the boss.
function hasTakenFromTheRich({ answers }) {
  return answers.get("homeless-or-ceo") === PULL && answers.get(BOSS_KEY) === PULL;
}

function hasSavedTheRich({ answers }) {
  return answers.get("homeless-or-ceo") === LEAVE && answers.get(BOSS_KEY) === LEAVE;
}

function hasSavedEveryKid({ answers }) {
  return (
    answers.get("old-lady-or-baby") === LEAVE &&
    answers.get("grandma-or-baby") === LEAVE &&
    answers.get("firefighter-or-kid") === LEAVE &&
    answers.get("family-or-strangers") === PULL
  );
}

// The first rule that fits gives the title.
// describeWhy: the line that explains the title. It always comes first, because the shared text takes only the
// first line. A title without it is explained by the first line of LINES or NEVER_PULLED_LINES that fits.
// tellsAnswersTo: the dilemmas that this line tells already, so no other line tells them again.
export const TITLES = [
  { title: "Hands off the lever", fits: hasNeverPulled },
  { title: "Full-time lever puller", fits: hasAlwaysPulled },
  { title: "Strictly by the numbers", fits: hasAlwaysSavedBiggerGroup },
  {
    title: "Absolute legend",
    fits: (player) =>
      hasGivenUpEverything(player) && player.answers.get("you-on-the-track") === PULL,
    describeWhy: describeYourself,
  },
  {
    title: "Hero of the playground",
    fits: hasSavedEveryKid,
    describeWhy: () =>
      "The baby, the kid from the fire, the family's little kid: you saved every one of them.",
  },
  {
    title: "Certified psycho",
    fits: ({ answers }) =>
      answers.get("stranger-or-money") === LEAVE && answers.get("stranger-or-car") === LEAVE,
    describeWhy: () => "You kept a million dollars and your ex's car. It cost two strangers.",
    tellsAnswersTo: ["stranger-or-money", "stranger-or-car"],
  },
  {
    title: "Just here for the crash",
    fits: ({ answers }) => answers.get("three-or-three") === PULL,
    describeWhy: describeThreeOrThree,
  },
  {
    title: "Not over your ex",
    fits: ({ answers }) =>
      answers.get("stranger-or-car") === LEAVE && answers.get("ex-or-car") === PULL,
    describeWhy: describeEx,
  },
  {
    title: "Out of the will",
    fits: (player) =>
      hasGivenUpMom(player) &&
      player.answers.has("mom-shouts") &&
      player.answers.get("you-on-the-track") === LEAVE,
  },
  {
    title: "Robin Hood",
    fits: hasTakenFromTheRich,
    describeWhy: () =>
      "You saved a homeless man and a robber. A rich CEO and your boss paid for it.",
    tellsAnswersTo: [BOSS_KEY],
  },
  {
    title: "Family first",
    fits: (player) => hasKeptMom(player) && player.answers.get("grandma-or-baby") === PULL,
  },
  {
    title: "Leader of the pack",
    fits: ({ answers }) =>
      answers.get("strangers-or-dog") === LEAVE && answers.get("dogs-or-hater") === PULL,
    describeWhy: describeDogs,
  },
  {
    title: "Can't be bought",
    fits: hasGivenUpEverything,
    describeWhy: describeThings,
  },
  {
    title: "Employee of the month",
    fits: hasSavedTheRich,
    describeWhy: () => "You saved your boss and a rich CEO. Somebody wants that promotion.",
    tellsAnswersTo: [BOSS_KEY],
  },
  {
    title: "Still thinking about it",
    fits: hasChangedMind,
    describeWhy: describeChangedMind,
  },
  {
    title: "Does what Mom says",
    fits: ({ answers }) =>
      answers.get("strangers-or-mom") === LEAVE && answers.get("mom-shouts") === PULL,
  },
  { title: "Mom's bodyguard", fits: hasKeptMom },
  {
    title: "Open to offers",
    fits: ({ answers }) => answers.get("stranger-or-money") === LEAVE,
    describeWhy: describeThings,
  },
  {
    title: "Takes one for the team",
    fits: ({ answers }) => answers.get("you-on-the-track") === PULL,
    describeWhy: describeYourself,
  },
  {
    title: "Grandma's favorite",
    fits: ({ answers }) => answers.get("grandma-or-baby") === PULL,
    describeWhy: describeGrandma,
  },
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
    return 'You kept your mom safe until she shouted "Pull it!". Then you did as you were told.';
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
    const start = "You'll pull to save five people, but not if it costs you your mom.";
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
      : "You'd give your own life for five strangers.";
  }
  if (hasGivenUpMom(player)) {
    return "Five strangers can have your mom, but not you.";
  }
  if (hasPulledForFive(player)) {
    return "One life for five is a fair trade, unless it's yours.";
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
      : "You chose a baby over your grandma. She'll remember this.";
  }
  if (oldLady === LEAVE && grandma === PULL) {
    return "The baby won against an old lady, but not against your grandma.";
  }
  if (oldLady === PULL && grandma === LEAVE) {
    return "You saved an old lady you don't know, but not your own grandma. She'll remember this.";
  }
  if (grandma === PULL) {
    return "The baby lost twice: to an old lady, and to your grandma.";
  }
  return "You chose the baby both times, even over your own grandma.";
}

// The car of the ex, first against a stranger and then against the ex. Nothing when it lost both times.
function describeEx({ answers }) {
  const stranger = answers.get("stranger-or-car");
  const ex = answers.get("ex-or-car");
  if (stranger === PULL && ex === LEAVE) {
    return "You gave up your ex's car for a stranger, but not for your ex.";
  }
  if (stranger === LEAVE && ex === PULL) {
    return "A stranger was not worth your ex's car. Your ex was.";
  }
  if (stranger === LEAVE && ex === LEAVE) {
    return "You chose your ex's car over a stranger, and then over your ex. It must be a nice car.";
  }
  return null;
}

// Your dog and the five others. Only for a player who saved all of them, or none.
function describeDogs({ answers }) {
  const ownDog = answers.get("strangers-or-dog");
  const fiveDogs = answers.get("dogs-or-hater");
  if (ownDog === LEAVE && fiveDogs === PULL) {
    return "You saved all six dogs. It cost three people.";
  }
  if (ownDog === PULL && fiveDogs === LEAVE) {
    return "Six dogs, and you saved none of them. The dog hater says hi.";
  }
  return null;
}

// Two or more things, each against its own strangers, are just "strangers".
function describeStrangers(things) {
  return things.length === 1 ? things[0].strangers : "strangers";
}

function describeThings(player) {
  const { answers } = player;
  const answered = THINGS_AGAINST_STRANGERS.filter(
    ({ key, describeMore }) => answers.has(key) && !describeMore?.(player),
  );
  if (answered.length === 0) {
    return null;
  }
  const saved = answered.filter(({ key }) => answers.get(key) === LEAVE);
  if (saved.length === 0) {
    const start = `You gave up ${joinNames(answered)} to save ${describeStrangers(answered)}.`;
    return answers.get(BOSS_KEY) === LEAVE ? `${start} Your boss is fine.` : start;
  }
  const start = `You chose ${joinNames(saved)} over ${describeStrangers(saved)}.`;
  return answers.get(BOSS_KEY) === PULL ? `${start} Your boss was not so lucky.` : start;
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
  return "The first dilemma came back near the end, and you changed your mind.";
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
  return "The first dilemma came back near the end, and you gave the same answer.";
}

// The lines of a player who never pulled. They say what happened without the player, because "You chose
// your dog" is not true for somebody who did nothing in every dilemma.

function describeMomIgnored({ answers }) {
  if (answers.has("mom-shouts")) {
    return 'Your mom shouted "Pull it!". You still did nothing.';
  }
  if (answers.has("strangers-or-mom")) {
    return "Your mom is fine, and you didn't lift a finger.";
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
  const boss = { key: BOSS_KEY, name: "your boss" };
  const spared = [...THINGS_AGAINST_STRANGERS, boss].filter(({ key }) => answers.has(key));
  if (spared.length === 0) {
    return null;
  }
  return `Nothing happened to ${joinNames(spared)}. You can't take the credit.`;
}

function describeThreeOrThreeLeft({ answers }) {
  if (!answers.has("three-or-three")) {
    return null;
  }
  return "Three strangers or three strangers: the one time nobody can blame you.";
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
  describeChangedMind,
  describeEx,
  describeDogs,
  describeThings,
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
  const why = rule?.describeWhy?.(player) ?? null;
  const toldKeys = rule?.tellsAnswersTo ?? [];
  const answersToTell = new Map([...answers].filter(([key]) => !toldKeys.includes(key)));
  const lines = (hasNeverPulled(player) ? NEVER_PULLED_LINES : LINES)
    .map((describe) => describe({ picks, answers: answersToTell }))
    .filter((line) => line !== null && line !== why);
  return {
    title: rule ? rule.title : null,
    lines: (why ? [why, ...lines] : lines).slice(0, MAX_LINES),
  };
}

// The position of the player's pick in a dilemma from the dilemma list, or null without a pick.
function findPickedPosition(dilemma) {
  const option = dilemma?.options.find(({ id }) => id === dilemma.pickedOptionId);
  return option ? option.position : null;
}

// After the vote on the starter dilemma that asks the first one again: does the player still give the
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
