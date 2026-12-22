// The last link of a friend that the player opened, for the end of the game. It stays in the browser until the player
// deletes the own answers.
import { forget, readSaved, save } from "../../browser/storage.js";
import { readFriendLink } from "./friendLink.js";

const STORAGE_KEY = "friend";

// It keeps the link also when the browser can save nothing.
let currentHash = null;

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

export function forgetFriend() {
  currentHash = null;
  forget(STORAGE_KEY);
}
