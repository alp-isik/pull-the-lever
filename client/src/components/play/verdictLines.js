// The lines of the verdict: each one says something about the player's own answers. A line needs its answers: when
// one is missing, the line is left out (null) or says less.
// The player: see playerAnswers.js.
import { joinWords } from "../words.js";
import {
  BOSS_KEY,
  countBiggerGroupAnswers,
  END_KEY,
  hasAlwaysPulled,
  hasAlwaysSavedBiggerGroup,
  hasChangedMind,
  hasGivenUpMom,
  hasKeptMom,
  hasSavedEveryRobot,
  hasNeverPulled,
  hasPulledForFive,
  LEAVE,
  PULL,
  START_KEY,
  THINGS_AGAINST_STRANGERS,
} from "./playerAnswers.js";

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
  // Who always pulled hears that already (describeHabit).
  if (!hasAlwaysSavedBiggerGroup(player) || hasAlwaysPulled(player)) {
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

export function describeYourself(player) {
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

export function describeGrandma({ answers }) {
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
export function describeEx({ answers }) {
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
export function describeDogs({ answers }) {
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

export function describeRobots(player) {
  if (!hasSavedEveryRobot(player)) {
    return null;
  }
  return "A stranger, two hunters and a human are gone. Every robot in this game is fine.";
}

// The things with a line of their own, which only some players get. Who gets it does not hear about the thing twice.
const OWN_LINES = {
  "strangers-or-dog": describeDogs,
  "stranger-or-car": describeEx,
};

// Things named "a", "b" and "c" become "a, b and c".
function joinNames(things) {
  return joinWords(things.map(({ name }) => name));
}

// Two or more things, each against its own strangers, are just "strangers".
function describeStrangers(things) {
  return things.length === 1 ? things[0].strangers : "strangers";
}

export function describeThings(player) {
  const { answers } = player;
  const answered = THINGS_AGAINST_STRANGERS.filter(
    ({ key }) => answers.has(key) && !OWN_LINES[key]?.(player),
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

export function describeChangedMind(player) {
  if (!hasChangedMind(player)) {
    return null;
  }
  return "The first dilemma came back near the end, and you changed your mind.";
}

function describeWhoIsHuman({ answers }) {
  if (answers.get("who-is-human") !== LEAVE) {
    return null;
  }
  return "Only one of the two humans had tears. You saved the other one.";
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

function describeWhoIsHumanLeft({ answers }) {
  if (!answers.has("who-is-human")) {
    return null;
  }
  return "The human cried real tears. The lever still didn't move.";
}

// In both lists the most telling lines come first. Only the first MAX_LINES that fit the player show.
export const NEVER_PULLED_LINES = [
  describeHabit,
  describeMomIgnored,
  describeYourselfSpared,
  describeGrandmaLeft,
  describeThingsSpared,
  describeWhoIsHumanLeft,
  describeSameAnswer,
];

export const LINES = [
  describeHabit,
  describeBiggerGroup,
  describeMom,
  describeYourself,
  describeGrandma,
  describeChangedMind,
  describeEx,
  describeDogs,
  describeRobots,
  describeThings,
  describeWhoIsHuman,
  describeSameAnswer,
];
