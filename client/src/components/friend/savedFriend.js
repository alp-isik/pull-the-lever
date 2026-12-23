// The last link of a friend that the player opened, for the end of the game, and if the player asked a friend to play. Both
// stay in the browser until the player deletes the own answers.
import { forget, readSaved, save } from "../../browser/storage.js";
import { readFriendLink } from "./friendLink.js";

const STORAGE_KEY = "friend";
const SENT_KEY = "sentLink";

// They keep the two also when the browser can save nothing.
let currentHash = null;
let isLinkSent = false;

// hash: of an address that readFriendLink can read.
export function keepFriend(hash) {
  currentHash = hash;
  save(STORAGE_KEY, hash);
}

// Returns { hash, kind, answers }, or null without a friend.
export function getSavedFriend() {
  const hash = currentHash ?? readSaved(STORAGE_KEY) ?? "";
  const link = readFriendLink(hash);
  return link && { hash, ...link };
}

// A friend can play now, and send the answers back. Nobody knows if the player pasted the link, so a copy counts, and so
// does the text that the page showed to copy by hand.
export function rememberSentLink() {
  isLinkSent = true;
  save(SENT_KEY, "yes");
}

export function hasSentLink() {
  return isLinkSent || readSaved(SENT_KEY) !== null;
}

export function forgetFriend() {
  currentHash = null;
  isLinkSent = false;
  forget(STORAGE_KEY);
  forget(SENT_KEY);
}
