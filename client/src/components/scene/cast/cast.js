// Who or what stands on a track, from its label. A label that names a kind of person, such as
// "1 railway worker" or "Your mom", gets that doll. Any other label, also one the admin adds, gets
// the plain dolls.

// Things, not people: one on the track, without a face. A person in a car is not a car.
const THING_RULES = [
  { thing: "car", pattern: /^(?!.*\b(in|with)\b).*\bcar\s*$/i },
  { thing: "bag", pattern: /\bbags? of money\b/i },
];

// The first rule that matches the label wins, and its dolls repeat to fill the track. "you" only
// matches the whole label, so "Your child" is a child and "1 + your trial" gets plain dolls.
// "pregnant" comes before "mother", so "Mother-to-be" is the pregnant doll. The dog comes first, so
// "Your family dog" is a dog. A person with a dog is not. Somebody special of a starter question never has the face of
// a stranger or of somebody else there (client/test/cast.test.js), so the ex, the brother, his husband, the dog hater
// and the hunters borrow the doll of another kind of person. The old lady is the grandma: a starter question says so.
// roles: who the dolls are, when that is not what their name says.
const DOLL_RULES = [
  { dolls: ["dog"], pattern: /^(?!.*\b(and|with)\b).*\bdogs?\s*$/i },
  { dolls: ["villain"], pattern: /\b(man who tied|captors?|enemy|enemies)\b/i },
  { dolls: ["selfie"], pattern: /\bselfie/i },
  { dolls: ["influencer-1", "influencer-2", "influencer-3"], pattern: /\binfluencers?\b/i },
  { dolls: ["worker"], pattern: /\bworkers?\b/i },
  { dolls: ["baby"], pattern: /\b(baby|babies)\b/i },
  { dolls: ["child"], pattern: /\b(child(ren)?|kids?)\b/i },
  { dolls: ["teenager"], pattern: /\bteenagers?\b/i },
  { dolls: ["prisoner"], pattern: /\b(murderers?|prisoners?)\b/i },
  { dolls: ["robber"], pattern: /\brobbers?\b/i },
  { dolls: ["surgeon"], pattern: /\b(surgeons?|doctors?)\b/i },
  { dolls: ["scientist"], pattern: /\bscientists?\b/i },
  { dolls: ["teacher", "nurse", "firefighter"], pattern: /\bhelpers\b/i },
  { dolls: ["teacher"], pattern: /\bteachers?\b/i },
  { dolls: ["nurse"], pattern: /\bnurses?\b/i },
  { dolls: ["firefighter"], pattern: /\bfirefighters?\b/i },
  { dolls: ["homeless"], pattern: /\bhomeless\b/i },
  { dolls: ["ceo"], pattern: /\bceos?\b/i },
  { dolls: ["boss"], pattern: /\bboss(es)?\b/i },
  { dolls: ["pregnant"], pattern: /\b(pregnant|mothers?-to-be)\b/i },
  { dolls: ["grandma"], pattern: /\bgrand(ma|mother)s?\b/i },
  { dolls: ["old"], pattern: /\baged (8|9)\d\b/i },
  {
    dolls: ["grandma", "old"],
    roles: ["old", "old"],
    pattern: /\bold (lady|ladies|woman|women)\b/i,
  },
  {
    dolls: ["selfie", "child", "dad", "child", "child"],
    roles: ["mother", "child", "dad", "child", "child"],
    pattern: /\bfamily\b/i,
  },
  { dolls: ["mother"], pattern: /\b(mothers?|moms?)\b/i },
  { dolls: ["dad"], pattern: /\b(fathers?|dads?)\b/i },
  { dolls: ["beggar"], pattern: /\bbegs?\b/i },
  { dolls: ["villain", "worker"], roles: ["hunter", "hunter"], pattern: /\brobot hunters?\b/i },
  { dolls: ["robot-2"], pattern: /\bfree robots?\s*$/i },
  { dolls: ["robot"], pattern: /\brobots?\s*$/i },
  { dolls: ["influencer-1"], roles: ["ex"], pattern: /\bex\s*$/i },
  { dolls: ["teacher"], roles: ["brother"], pattern: /\bbrothers?\b/i },
  { dolls: ["influencer-2"], roles: ["husband"], pattern: /\bhusbands?\b/i },
  { dolls: ["influencer-3"], roles: ["hater"], pattern: /\bhaters?\b/i },
  { dolls: ["you"], pattern: /^\s*you\s*$/i },
];

// The bottom track takes the plain dolls from the other end, so the two tracks look different.
const PLAIN_DOLLS = {
  top: ["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"],
  bottom: ["doll-6", "doll-5", "doll-4", "doll-3", "doll-2"],
};

// Two who say that they are the human. Both look like people, and the one on the lower track is the robot: robot-3
// (LOOKS_LIKE).
const HUMAN_LABEL = /\bI'm the human\b/i;
const HUMAN_DOLLS = {
  top: { dolls: ["doll-4"] },
  bottom: { dolls: ["robot-3"] },
};

const MAX_DOLLS = 5;

function findRule(rules, label) {
  return rules.find(({ pattern }) => pattern.test(label ?? ""));
}

export function isThing(name) {
  return THING_RULES.some(({ thing }) => thing === name);
}

// Where the cast of a track is:
// - "track": on the track. This is the usual place, and the only one for a thing.
// - "lever": the player stands with the lever on the lower track, for the label "You".
// - "tram": passengers on the lower answer sit in the tram, and a pull derails it.
export function getPlace(side, label) {
  if (side === "top" || findRule(THING_RULES, label)) {
    return "track";
  }
  if (findRule(DOLL_RULES, label)?.dolls[0] === "you") {
    return "lever";
  }
  if (/\bpassengers?\b/i.test(label ?? "")) {
    return "tram";
  }
  return "track";
}

// What repeats on a track: the rule of its label, or the plain dolls. Passengers are always plain people.
function findPeople(side, label) {
  const plainPeople = { dolls: PLAIN_DOLLS[side] };
  if (getPlace(side, label) === "tram") {
    return plainPeople;
  }
  if (HUMAN_LABEL.test(label ?? "")) {
    return HUMAN_DOLLS[side];
  }
  return findRule(DOLL_RULES, label) ?? plainPeople;
}

// The names of the dolls on a track, left to right: one for each person, at most MAX_DOLLS. A
// thing is always alone, and so is the player at the lever.
export function getCast(side, label, people) {
  const thingRule = findRule(THING_RULES, label);
  if (thingRule) {
    return [thingRule.thing];
  }
  if (getPlace(side, label) === "lever") {
    return ["you"];
  }
  const count = Math.min(Math.max(people, 1), MAX_DOLLS);
  const { dolls } = findPeople(side, label);
  return Array.from({ length: count }, (_, index) => dolls[index % dolls.length]);
}

// Who each of the names of getCast is, such as "ex", "mother" or "doll". Most dolls are what their name says, without
// its number.
export function getRoles(side, label, people) {
  const names = getCast(side, label, people);
  const { roles } = isThing(names[0]) ? {} : findPeople(side, label);
  return names.map((name, index) => roles?.[index % roles.length] ?? name.replace(/-\d$/, ""));
}

// Whose pictures a doll has until the hit, when it has only a dead and a standing one of its own. It never shows the
// tears of the other one.
export const LOOKS_LIKE = { "robot-3": "dad" };

// A robot has no tears in any picture, and it loses oil in place of blood.
export function isRobot(name) {
  return /^robot\b/.test(name);
}
