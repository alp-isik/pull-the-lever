// The last dilemma the player saw, as { id, number }, for a problem report. The number is its place
// in the game, as in "Dilemma 7 of 21". It stays after a reload, because a player often reloads the
// page when something is broken, and it goes away with the tab.
import { readSavedForTab, saveForTab } from "../../browser/storage.js";

const STORAGE_KEY = "lastDilemma";

export function saveLastDilemma(dilemma) {
  saveForTab(STORAGE_KEY, dilemma);
}

// null when the player saw no dilemma yet.
export function readLastDilemma() {
  return readSavedForTab(STORAGE_KEY);
}
