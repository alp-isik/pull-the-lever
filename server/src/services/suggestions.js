import { Suggestion } from "../models/index.js";
import { MAX_LISTED } from "../validation.js";

// text: clean text from parseText in validation.js.
export async function createSuggestion(text) {
  return Suggestion.create({ text });
}

// Oldest first, so the admin reads them in the order they came in. At most MAX_LISTED: after a delete
// and a reload, the next ones show.
export async function findOldestSuggestions() {
  return Suggestion.findAll({ order: [["id", "ASC"]], limit: MAX_LISTED });
}

export function toSuggestionJson(suggestion) {
  return { id: suggestion.id, text: suggestion.text, createdAt: suggestion.createdAt };
}

// Return false if the suggestion does not exist.
export async function deleteSuggestion(suggestionId) {
  const deletedCount = await Suggestion.destroy({ where: { id: suggestionId } });
  if (deletedCount === 0) {
    return false;
  }
  return true;
}
