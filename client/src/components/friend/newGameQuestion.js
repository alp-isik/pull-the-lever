// What the question before a new game says. The player's answers always go. With a friend in the game that ends a
// comparison too, and then the question says so.
import { compareAnswers } from "./compare.js";
import { getSavedFriend, hasSentLink } from "./savedFriend.js";

// answers: of the player, from getAnswers.
export function getNewGameQuestion(answers) {
  const friend = getSavedFriend();
  if (friend && compareAnswers(answers, friend.answers).total > 0) {
    return "A new game deletes your answers and your friend's, so you can't compare them anymore.";
  }
  if (hasSentLink()) {
    return "A new game deletes your answers. If a friend answers your link later, there's nothing to compare.";
  }
  return "A new game deletes your answers from this one. You can't get them back.";
}
