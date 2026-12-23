// The list of dilemmas with the player's picks, as the server sends it.

// Find the first dilemma at or after startIndex that the player has not answered.
// Then a page reload does not restart the game, and the player never sees a dilemma twice.
// Return dilemmas.length when every dilemma from startIndex on is answered.
export function findUnansweredIndex(dilemmas, startIndex) {
  for (let index = startIndex; index < dilemmas.length; index += 1) {
    if (dilemmas[index].pickedOptionId === null) {
      return index;
    }
  }
  return dilemmas.length;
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
