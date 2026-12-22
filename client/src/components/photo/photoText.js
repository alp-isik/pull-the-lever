// The words of the group photo: the board in front of it, and its description for screen readers.
// The board counts everyone the player hit. Its rules, in this order:
// 1. The big line names the people, the dogs and the player: "You hit 39 people, a dog and yourself."
//    Then the small line adds the things: "Also your ex's car and a million dollars."
// 2. With no thing hit, the small line names one that the player spared, when there was one:
//    "The money is fine."
// 3. When only things were hit, they are the big line, and the small one says "Nobody got hurt."
// Plain JavaScript without React, so the tests can run it without a browser.
import { isThing } from "../scene/cast/cast.js";
import { getKind } from "./hits.js";

// The board on the page speaks to the player, and the one on the shared picture is the player who speaks.
const VOICES = {
  you: { subject: "You", self: "yourself", owner: "your" },
  me: { subject: "I", self: "myself", owner: "my" },
};

// The two things of the starter dilemmas, with a name of their own. The car of the ex is in two of them. Any
// other car or bag, from the admin form, is just "a car" or "a bag of money".
const STARTER_CARS = ["stranger-or-car", "ex-or-car"];
const STARTER_MONEY = "stranger-or-money";

// What each kind of doll is called in the description.
const KIND_NAMES = {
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
};

// "a, b and c"
function join(parts) {
  if (parts.length < 2) {
    return parts.join("");
  }
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

function count(number, one, many) {
  return `${number} ${number === 1 ? one : many}`;
}

function countHits(hits, name) {
  return hits.filter((hit) => hit.name === name).length;
}

function nameThings(hits, owner) {
  const parts = [];
  const cars = hits.filter(({ name }) => name === "car");
  const bags = hits.filter(({ name }) => name === "bag");
  if (cars.length > 0 && cars.every(({ key }) => STARTER_CARS.includes(key))) {
    // It is the same car.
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

// People, dogs and the player.
function nameLiving(hits, self) {
  const dogs = countHits(hits, "dog");
  const selves = countHits(hits, "you");
  const people = hits.filter(({ name }) => !isThing(name)).length - dogs - selves;
  const parts = [];
  if (people > 0) {
    parts.push(count(people, "person", "people"));
  }
  if (dogs > 0) {
    // A space that keeps "a" and "dog" on one line.
    parts.push(dogs === 1 ? "a\u00a0dog" : `${dogs} dogs`);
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
  if (STARTER_CARS.some(hasAnswered)) {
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
      main: `${subject} hit ${join(living)}.`,
      more: things.length > 0 ? `Also ${join(things)}.` : describeSpared(picks, owner),
    };
  }
  if (things.length > 0) {
    return { main: `${subject} hit ${join(things)}.`, more: "Nobody got hurt." };
  }
  return { main: `${subject} hit nobody.`, more: null };
}

// What a screen reader says for the photo: who stands there, the biggest groups first, and the things.
export function describePhoto(hits) {
  const counts = new Map();
  for (const hit of hits) {
    if (!isThing(hit.name) && hit.name !== "you") {
      const kind = getKind(hit);
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
  }
  const groups = [...counts]
    .sort(([, first], [, second]) => second - first)
    .map(([kind, number]) => count(number, ...KIND_NAMES[kind]));
  if (countHits(hits, "you") > 0) {
    groups.unshift("you");
  }
  const things = nameThings(hits, "your");
  if (groups.length === 0) {
    return things.length === 0 ? "An empty track." : `A photo of ${join(things)}, broken.`;
  }
  const thingsText = things.length === 0 ? "" : ` Next to them, broken: ${join(things)}.`;
  return `A group photo of everyone you hit, standing in rows with X eyes: ${join(groups)}.${thingsText}`;
}
