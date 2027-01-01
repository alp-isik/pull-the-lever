import { getSavedFriend } from "./savedFriend.js";

// True for a player who came by the link of a friend, when the game still has any of the friend's dilemmas.
export function isAgainstFriend(dilemmas) {
  const friend = getSavedFriend();
  return friend !== null && dilemmas.some(({ key }) => friend.answers.has(key));
}

// True when so few people voted that the split would tell the player what the friend picked.
export function doesSplitTellOnFriend(results, dilemma) {
  const friend = getSavedFriend();
  return (
    results?.category === "notEnoughData" && friend !== null && friend.answers.has(dilemma.key)
  );
}
