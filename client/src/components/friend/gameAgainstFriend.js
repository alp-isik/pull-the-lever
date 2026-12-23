// The line on the Play page and the front page for a player who came by the link of a friend. The game is played blind, so
// it says nothing about the friend's answers.
import { getSavedFriend } from "./savedFriend.js";

// dilemmas: of the game. toGo: how many of them the player has not answered yet.
// Returns the two parts of the line, or null without a friend, or when the game has none of the friend's dilemmas any more.
export function describeGameAgainstFriend(dilemmas, toGo) {
  const friend = getSavedFriend();
  if (!friend || !dilemmas.some(({ key }) => friend.answers.has(key))) {
    return null;
  }
  return { title: "Against your friend", toGo: toGo === 0 ? "all done" : `${toGo} to go` };
}
