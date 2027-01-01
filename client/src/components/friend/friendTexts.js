// What the page of two friends says: how much they agree, and each fight in words. The words about who was hit come
// from the labels of the tracks, so a new dilemma needs no text here.
import { formatPercentAtStart } from "../play/percent.js";
import { startSmall } from "../words.js";

// With fewer answers, the share of them says too little about two people.
const MIN_ANSWERS_FOR_COMMENT = 5;

// The first one whose share is reached. share: from 0 to 1.
const COMMENTS = [
  { share: 0.75, text: "You two could share a lever." },
  { share: 0.5, text: "Good friends. Just never wait for a trolley together." },
  { share: 0.25, text: "You fight more than you agree. Stick to the weather." },
  { share: 0, text: "How are you two still friends?" },
];

export function describeAgreement({ agreed, total }) {
  return `You agree on ${agreed} of ${total}.`;
}

// kind: of the link. A link that comes back from a friend is never the player's own one.
// Returns null when there is too little to say something about.
export function commentAgreement({ agreed, total }, kind) {
  if (total < MIN_ANSWERS_FOR_COMMENT) {
    return null;
  }
  if (agreed === total) {
    return kind === "ask"
      ? "Is this your own link? That explains it. If not, you found your twin."
      : "Not one fight. You found your twin.";
  }
  if (agreed === 0) {
    return "Not even once. That takes talent.";
  }
  return COMMENTS.find(({ share }) => agreed / total >= share).text;
}

// "1 person" is "the person", "Family of 3" is "the family of 3", "Your mom" is "your mom", and "The kid he saved" is
// "the kid": the sentence does not say yet who "he" is.
function nameTrack(label) {
  if (/^you$/i.test(label)) {
    return "yourself";
  }
  const name = label
    .replace(/^1 who\b/, "the one who")
    .replace(/^1 /, "the ")
    .replace(/^(the \w+) (he|she|they) \w+$/i, "$1")
    // What somebody says, as in the question of the robot who looks like a human.
    .replace(/^".*"$/, "the one who said $&");
  const text = startSmall(name);
  return /^(the|an?|your|his|her|their)\b/.test(text) ? text : `the ${text}`;
}

// "His husband" across from "Your brother" is "your brother's husband" where the sentence names him first. Without it,
// "Your friend hit his husband" would be about the husband of the friend.
function nameOwner(name, otherName) {
  return /^your\b/.test(otherName) ? name.replace(/^(his|her|their)\b/, `${otherName}'s`) : name;
}

// The same for the friend: "their mom" and "themselves".
function toFriendWords(name) {
  return name.replace(/^yourself$/, "themselves").replace(/^your\b/, "their");
}

// The names of both tracks: first the one that was hit, then the one that was saved.
function nameTracks(options, position) {
  return [position, 1 - position].map((track) =>
    nameTrack(options.find((option) => option.position === track).trackLabel),
  );
}

// "The 3 strangers" on both tracks: the second time they are "the other 3 strangers".
function nameOther(name, otherName) {
  return name === otherName ? name.replace(/^the /, "the other ") : name;
}

// options: of the dilemma. position: of the answer that somebody picked.
// Returns such as "You hit the 5 strangers to save your mom."
export function describeSide(options, position, isFriend) {
  const [hit, saved] = nameTracks(options, position);
  const savedName = nameOther(saved, hit);
  const hitName = nameOwner(hit, saved);
  if (isFriend) {
    return `Your friend hit ${toFriendWords(hitName)} to save ${toFriendWords(savedName)}.`;
  }
  return `You hit ${hitName} to save ${savedName}.`;
}

// The same difference in short: whom each of the two hit. position: of the player's answer.
export function describeBothHits(options, position) {
  const [mine, theirs] = nameTracks(options, position);
  const theirName = toFriendWords(nameOwner(nameOther(theirs, mine), mine));
  return `You hit ${nameOwner(mine, theirs)}. Your friend hit ${theirName}.`;
}

// One line for each of the fights, so no two say the same.
const WITH_YOU = [
  "Be nice about it.",
  "Your friend has some explaining to do.",
  "Try not to look smug.",
];
const WITH_FRIEND = ["Awkward.", "You have some explaining to do.", "You will hear about this."];
const SPLIT = ["Keep arguing.", "Nobody wins this one.", "Settle it over coffee."];

// What the other players say about a fight. pick: from the summary. index: of the fight.
export function judgeFight({ category, agreePercent, agreeVotes, totalVotes }, index) {
  if (category === "notEnoughData") {
    return "Too few people have voted on this one to say who's right.";
  }
  if (category === "closeCall") {
    return `People are split on this one too. ${SPLIT[index]}`;
  }
  if (category === "mainstream") {
    const share = formatPercentAtStart(agreePercent, agreeVotes, totalVotes);
    return `${share} of people are with you. ${WITH_YOU[index]}`;
  }
  const share = formatPercentAtStart(100 - agreePercent, totalVotes - agreeVotes, totalVotes);
  return `${share} of people are with your friend. ${WITH_FRIEND[index]}`;
}
