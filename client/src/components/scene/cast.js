// Which painted dolls stand on a track, from its label. A label that names a kind of person, such
// as "1 railway worker" or "Your mother", gets that doll. Any other label, also one the admin
// adds, gets the plain dolls. A doll the tram hits becomes its dead doll. Plain JavaScript
// without React, so the server tests can run it.

// The first rule that matches the label wins. "you" only matches the whole label, so "Your child"
// is a child and "1 + your trial" gets plain dolls. "pregnant" comes before
// "mother", so "Mother-to-be" is the pregnant doll.
const ROLE_RULES = [
  { role: "villain", pattern: /\b(man who tied|captor|enemy)\b/i },
  { role: "selfie", pattern: /\bselfie/i },
  { role: "worker", pattern: /\bworkers?\b/i },
  { role: "child", pattern: /\bchild(ren)?\b/i },
  { role: "prisoner", pattern: /\bmurderers?\b/i },
  { role: "robber", pattern: /\brobbers?\b/i },
  { role: "surgeon", pattern: /\b(surgeons?|doctors?)\b/i },
  { role: "scientist", pattern: /\bscientists?\b/i },
  { role: "pregnant", pattern: /\b(pregnant|mother-to-be)\b/i },
  { role: "mother", pattern: /\bmother\b/i },
  { role: "old", pattern: /\baged (8|9)\d\b/i },
  { role: "you", pattern: /^\s*you\s*$/i },
];

// The bottom track takes the plain dolls from the other end, so the two tracks look different.
const PLAIN_DOLLS = {
  top: ["doll-1", "doll-2", "doll-3", "doll-4", "doll-5"],
  bottom: ["doll-6", "doll-5", "doll-4", "doll-3", "doll-2"],
};

const MAX_DOLLS = 5;

function findRole(label) {
  const rule = ROLE_RULES.find(({ pattern }) => pattern.test(label));
  if (!rule) {
    return null;
  }
  return rule.role;
}

// The dolls that have a painted dead doll. The others (the other roles and plain doll 6) get one
// of the plain dead dolls.
const HAS_DEAD_DOLL = [
  "surgeon",
  "worker",
  "child",
  "old",
  "prisoner",
  "doll-1",
  "doll-2",
  "doll-3",
  "doll-4",
  "doll-5",
];
const PLAIN_DEAD_DOLLS = 5;

// The painted dead doll for a doll the tram hits: its own when there is one, else a plain one.
// index: the doll's place on its track, so the plain dead dolls on a track differ.
export function getDeadDoll(name, index) {
  if (HAS_DEAD_DOLL.includes(name)) {
    return `dead-${name}`;
  }
  return `dead-doll-${(index % PLAIN_DEAD_DOLLS) + 1}`;
}

// How many dolls stand on a track: one for each person, at most MAX_DOLLS.
export function getDollCount(people) {
  return Math.min(Math.max(people, 1), MAX_DOLLS);
}

// The doll names for a track, left to right.
export function getCast(side, label, people) {
  const count = getDollCount(people);
  const role = findRole(label ?? "");
  const dolls = [];
  for (let index = 0; index < count; index++) {
    if (role) {
      dolls.push(role);
    } else {
      dolls.push(PLAIN_DOLLS[side][index]);
    }
  }
  return dolls;
}
