// What the text of a starter dilemma says that a person on a track does, so the picture shows it too. By the
// key of the dilemma, not by its labels: a dilemma from the admin page has no key, so nobody acts there.
// sides: the tracks of the people who do it. face: how they look from the start of the round until the vote, and
// never calmer. shout: the words in the speech bubble (Shout.jsx), if there are any. Only one side can shout.
const ACTS = {
  "brother-or-husband": { sides: ["top", "bottom"], face: "crying" },
  "one-begs": { sides: ["bottom"], face: "crying" },
  "mom-shouts": { sides: ["bottom"], face: "scared", shout: "Pull it!" },
};

// Returns null when nobody acts. key: null for a dilemma from the admin page.
export function getAct(key) {
  return ACTS[key] ?? null;
}
