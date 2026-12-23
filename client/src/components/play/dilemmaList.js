// The list of dilemmas with the player's picks, as the server sends it.

// Find the first dilemma that the player has not answered, so a page reload does not restart the game.
// currentIndex: of the dilemma that the player answers now, which does not count, or null.
// Return dilemmas.length when every one is answered.
export function findUnansweredIndex(dilemmas, currentIndex = null) {
  const index = dilemmas.findIndex(
    (dilemma, position) => dilemma.pickedOptionId === null && position !== currentIndex,
  );
  return index === -1 ? dilemmas.length : index;
}

// The list with the player's pick in one dilemma.
export function keepPick(dilemmas, dilemmaId, pickedOptionId) {
  return dilemmas.map((dilemma) =>
    dilemma.id === dilemmaId ? { ...dilemma, pickedOptionId } : dilemma,
  );
}

export function countUnanswered(dilemmas) {
  return dilemmas.filter((dilemma) => dilemma.pickedOptionId === null).length;
}

// The text of the button that starts the game or goes on with it, from the list with the player's picks.
export function describeGame(dilemmas) {
  const answered = dilemmas.length - countUnanswered(dilemmas);
  if (answered === 0) {
    return "Play";
  }
  if (answered === dilemmas.length) {
    return "See your verdict";
  }
  return `Continue (${answered} of ${dilemmas.length})`;
}
