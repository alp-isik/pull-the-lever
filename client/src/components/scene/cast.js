// Who or what stands on a track, from its label. A label that names a kind of person, such as
// "1 railway worker" or "Your mom", gets that doll. Any other label, also one the admin adds, gets
// the plain dolls. Plain JavaScript without React, so the server tests can run it.

// Things, not people: one on the track, without a face. A person in a car is not a car.
const THING_RULES = [
  { thing: "car", pattern: /^(?!.*\b(in|with)\b).*\bcar\s*$/i },
  { thing: "bag", pattern: /\bbags? of money\b/i },
];

// The first rule that matches the label wins, and its dolls repeat to fill the track. "you" only
// matches the whole label, so "Your child" is a child and "1 + your trial" gets plain dolls.
// "pregnant" comes before "mother", so "Mother-to-be" is the pregnant doll.
const DOLL_RULES = [
  { dolls: ["villain"], pattern: /\b(man who tied|captor|enemy)\b/i },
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
  { dolls: ["pregnant"], pattern: /\b(pregnant|mother-to-be)\b/i },
  { dolls: ["grandma"], pattern: /\bgrand(ma|mother)s?\b/i },
  { dolls: ["old"], pattern: /\b(aged (8|9)\d|old (lady|ladies|woman|women))\b/i },
  { dolls: ["mother", "child", "dad", "child", "child"], pattern: /\bfamily\b/i },
  { dolls: ["mother"], pattern: /\b(mother|mom)\b/i },
  { dolls: ["dad"], pattern: /\b(father|dad)\b/i },
  { dolls: ["dog"], pattern: /\bdogs?\s*$/i },
  { dolls: ["beggar"], pattern: /\bbegs?\b/i },
  { dolls: ["you"], pattern: /^\s*you\s*$/i },
];

// The bottom track takes the plain dolls from the other end, so the two tracks look different.
const PLAIN_DOLLS = {
  top: ["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"],
  bottom: ["doll-6", "doll-5", "doll-4", "doll-3", "doll-2"],
};

const MAX_DOLLS = 5;

function findRule(rules, label) {
  return rules.find(({ pattern }) => pattern.test(label));
}

export function isThing(name) {
  return THING_RULES.some(({ thing }) => thing === name);
}

// Where the cast of a track is:
// - "track": on the track. This is the usual place.
// - "lever": the player stands with the lever on the lower track, for the label "You".
// - "tram": passengers on the lower answer sit in the tram, and a pull derails it.
export function getPlace(side, label) {
  if (side === "top") {
    return "track";
  }
  if (findRule(DOLL_RULES, label ?? "")?.dolls[0] === "you") {
    return "lever";
  }
  if (/\bpassengers?\b/i.test(label ?? "")) {
    return "tram";
  }
  return "track";
}

// The names of the dolls on a track, left to right: one for each person, at most MAX_DOLLS. A
// thing is always alone, and so is the player at the lever.
export function getCast(side, label, people) {
  const thingRule = findRule(THING_RULES, label ?? "");
  if (thingRule) {
    return [thingRule.thing];
  }
  if (getPlace(side, label) === "lever") {
    return ["you"];
  }
  const count = Math.min(Math.max(people, 1), MAX_DOLLS);
  const dolls = findRule(DOLL_RULES, label ?? "")?.dolls ?? PLAIN_DOLLS[side];
  return Array.from({ length: count }, (_, index) => dolls[index % dolls.length]);
}

// The dolls with a woman's voice. A child has it too: it is the nearest one to a high voice.
const WOMAN_VOICES = [
  "beggar",
  "child",
  "grandma",
  "influencer-1",
  "mother",
  "nurse",
  "old",
  "pregnant",
  "selfie",
];

// Whose voice is heard when a track is in danger (assets/sounds/voices/): one "man", "woman",
// "baby" or "dog", a "group" for more people, and null for a thing. names: what getCast returns.
export function getVoice(names) {
  const [name] = names;
  if (isThing(name)) {
    return null;
  }
  if (name === "baby" || name === "dog") {
    return name;
  }
  if (names.length > 1) {
    return "group";
  }
  return WOMAN_VOICES.includes(name) ? "woman" : "man";
}
