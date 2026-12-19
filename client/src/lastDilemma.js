// The last dilemma the player saw, as { id, number }, for a problem report. The number is its place
// in the game, as in "Dilemma 7 of 21". It stays after a reload, because a player often reloads the
// page when something is broken, and it goes away with the tab.

const STORAGE_KEY = "lastDilemma";

export function saveLastDilemma(dilemma) {
  // sessionStorage can throw, for example when the browser blocks site data.
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(dilemma));
  } catch {
    // Nothing to do: the report then goes without a dilemma.
  }
}

// null when the player saw no dilemma yet.
export function readLastDilemma() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}
