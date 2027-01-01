// The personal verdict at the end of the game: a title and a few lines about the player's own answers.
// What the answers say about the player: playerAnswers.js. The lines: verdictLines.js.
import {
  BOSS_KEY,
  hasAlwaysPulled,
  hasAlwaysSavedBiggerGroup,
  hasChangedMind,
  hasGivenUpEverything,
  hasGivenUpMom,
  hasKeptMom,
  hasSavedEveryRobot,
  hasNeverPulled,
  hasSavedEveryKid,
  hasSavedTheRich,
  hasTakenFromTheRich,
  LEAVE,
  MIN_ANSWERS_FOR_HABIT,
  PULL,
} from "./playerAnswers.js";
import {
  describeChangedMind,
  describeDogs,
  describeEx,
  describeGrandma,
  describeRobots,
  describeThings,
  describeYourself,
  LINES,
  NEVER_PULLED_LINES,
} from "./verdictLines.js";

const MAX_LINES = 5;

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
    title: "Certified psycho",
    fits: ({ answers }) =>
      answers.get("stranger-or-money") === LEAVE && answers.get("stranger-or-car") === LEAVE,
    describeWhy: () => "You chose a million dollars and your ex's car over two strangers.",
    tellsAnswersTo: ["stranger-or-money", "stranger-or-car"],
  },
  {
    title: "Just here for the crash",
    fits: ({ answers }) => answers.get("classic") === LEAVE && answers.get("derail") === PULL,
    describeWhy: () => "You didn't pull to save five people, but you did pull to derail a trolley.",
  },
  {
    title: "Toaster lawyer",
    fits: hasSavedEveryRobot,
    describeWhy: describeRobots,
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
    title: "Hero of the playground",
    fits: hasSavedEveryKid,
    describeWhy: () => "You saved the baby and the kid from the fire.",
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
