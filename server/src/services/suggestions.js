import { Suggestion } from "../models/index.js";
import { deleteRow, findOldestRows } from "./rows.js";

// text: clean text from parseText in validation.js.
export async function createSuggestion(text) {
  return Suggestion.create({ text });
}

export async function findOldestSuggestions() {
  return findOldestRows(Suggestion);
}

export function toSuggestionJson(suggestion) {
  return { id: suggestion.id, text: suggestion.text, createdAt: suggestion.createdAt };
}

// Return false if the suggestion does not exist.
export async function deleteSuggestion(suggestionId) {
  return deleteRow(Suggestion, suggestionId);
}
