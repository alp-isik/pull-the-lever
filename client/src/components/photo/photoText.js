// The words of the group photo: the board in front of it, and its description for screen readers.
// The board counts everyone the player hit. Its rules, in this order:
// 1. The big line names the people, the dogs, the robots and the player: "You hit 39 people, a dog and yourself."
//    Then the small line adds the things: "Also your ex's car and a million dollars."
// 2. With no thing hit, the small line names one that the player spared, when there was one:
//    "The money is fine."
// 3. When only things were hit, they are the big line, and the small one says "Nobody got hurt."
import { isThing } from "../scene/cast/cast.js";
import { countWord, joinWords } from "../words.js";
import { EX_CAR_KEYS, isExCar } from "./hits.js";

// The board on the page speaks to the player, and the one on the shared picture is the player who speaks.
const VOICES = {
  you: { subject: "You", self: "yourself", owner: "your" },
  me: { subject: "I", self: "myself", owner: "my" },
};

// The money of the starter dilemmas and the car of the ex have a name of their own. Any other car or bag, from the
// admin form, is just "a car" or "a bag of money".
const STARTER_MONEY = "stranger-or-money";

// What each role (cast.js) is called in the description.
const ROLE_NAMES = {
  doll: ["stranger", "strangers"],
  old: ["old lady", "old ladies"],
  baby: ["baby", "babies"],
  child: ["child", "children"],
  dad: ["dad", "dads"],
  mother: ["mom", "moms"],
  pregnant: ["pregnant woman", "pregnant women"],
  grandma: ["grandma", "grandmas"],
  teenager: ["teenager", "teenagers"],
  worker: ["worker", "workers"],
  prisoner: ["prisoner", "prisoners"],
  robber: ["robber", "robbers"],
  surgeon: ["surgeon", "surgeons"],
  scientist: ["scientist", "scientists"],
  teacher: ["teacher", "teachers"],
  nurse: ["nurse", "nurses"],
  firefighter: ["firefighter", "firefighters"],
  homeless: ["homeless man", "homeless men"],
  ceo: ["CEO", "CEOs"],
  boss: ["boss", "bosses"],
  beggar: ["woman who begs", "women who beg"],
  influencer: ["influencer", "influencers"],
  selfie: ["selfie taker", "selfie takers"],
  villain: ["villain", "villains"],
  dog: ["dog", "dogs"],
  ex: ["ex", "exes"],
  brother: ["brother", "brothers"],
  husband: ["husband", "husbands"],
  robot: ["robot", "robots"],
  hunter: ["robot hunter", "robot hunters"],
  hater: ["person who hates dogs", "people who hate dogs"],
};

function countHits(hits, name) {
  return hits.filter((hit) => hit.name === name).length;
}

function nameThings(hits, owner) {
  const parts = [];
  const cars = hits.filter(({ name }) => name === "car");
  const bags = hits.filter(({ name }) => name === "bag");
  if (cars.length > 0 && cars.every(isExCar)) {
    parts.push(`${owner} ex's car${cars.length === 1 ? "" : " twice"}`);
  } else if (cars.length > 0) {
    parts.push(cars.length === 1 ? "a car" : `${cars.length} cars`);
  }
  if (bags.length === 1) {
    parts.push(bags[0].key === STARTER_MONEY ? "a million dollars" : "a bag of money");
  } else if (bags.length > 1) {
    parts.push(`${bags.length} bags of money`);
  }
  return parts;
}

// People, dogs, robots and the player.
function nameLiving(hits, self) {
  const dogs = countHits(hits, "dog");
  const robots = hits.filter(({ role }) => role === "robot").length;
  const selves = countHits(hits, "you");
  const people = hits.filter(({ name }) => !isThing(name)).length - dogs - robots - selves;
  const parts = [];
  if (people > 0) {
    parts.push(countWord(people, "person", "people"));
  }
  if (dogs > 0) {
    // A space that keeps "a" and "dog" on one line.
    parts.push(dogs === 1 ? "a\u00a0dog" : `${dogs} dogs`);
  }
  if (robots > 0) {
    parts.push(robots === 1 ? "a\u00a0robot" : `${robots} robots`);
  }
  if (selves > 0) {
    parts.push(self);
  }
  return parts;
}

function describeSpared(picks, owner) {
  const hasAnswered = (key) => picks.some((pick) => pick.key === key);
  if (hasAnswered(STARTER_MONEY)) {
    return "The money is fine.";
  }
  if (EX_CAR_KEYS.some(hasAnswered)) {
    return `${owner.charAt(0).toUpperCase()}${owner.slice(1)} ex's car is fine.`;
  }
  return null;
}

// picks: from the summary. hits: from getHits(picks). voice: "you" for the page, "me" for the picture.
// Returns the two lines of the board, { main, more }. more can be null.
export function getBoardText(picks, hits, voice) {
  const { subject, self, owner } = VOICES[voice];
  const living = nameLiving(hits, self);
  const things = nameThings(hits, owner);
  if (living.length > 0) {
    return {
      main: `${subject} hit ${joinWords(living)}.`,
      more: things.length > 0 ? `Also ${joinWords(things)}.` : describeSpared(picks, owner),
    };
  }
  if (things.length > 0) {
    return { main: `${subject} hit ${joinWords(things)}.`, more: "Nobody got hurt." };
  }
  return { main: `${subject} hit nobody.`, more: null };
}

const TIMES = { 1: "", 2: " twice" };

// How often each name is in the list, the most common one first: [name, number].
function countNames(names) {
  const counts = new Map();
  for (const name of names) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort(([, first], [, second]) => second - first);
}

// What a screen reader says for the photo: who stands there, first the people of the player and then the biggest groups,
// and the things.
export function describePhoto(hits) {
  const others = hits.filter(({ name }) => !isThing(name) && name !== "you");
  const own = others.filter(({ ownName }) => ownName).map(({ ownName }) => ownName);
  const strangers = others.filter(({ ownName }) => !ownName).map(({ role }) => role);
  const groups = [
    ...countNames(own).map(([name, number]) => `${name}${TIMES[number] ?? ` ${number} times`}`),
    ...countNames(strangers).map(([role, number]) => countWord(number, ...ROLE_NAMES[role])),
  ];
  if (countHits(hits, "you") > 0) {
    groups.unshift("you");
  }
  const things = nameThings(hits, "your");
  if (groups.length === 0) {
    return things.length === 0 ? "An empty track." : `A photo of ${joinWords(things)}, broken.`;
  }
  const thingsText = things.length === 0 ? "" : ` Next to them, broken: ${joinWords(things)}.`;
  return `A group photo of everyone you hit, standing in rows with X eyes: ${joinWords(groups)}.${thingsText}`;
}
