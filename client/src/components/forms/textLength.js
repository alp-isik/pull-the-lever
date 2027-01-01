// A text that is too long stays whole in its field, and the form says by how much.
import { announce } from "../../browser/announce.js";
import { countWord } from "../words.js";

// "" when the text is not too long.
export function describeExcess(text, maxLength) {
  const excess = text.length - maxLength;
  if (excess <= 0) {
    return "";
  }
  return `Too long by ${countWord(excess, "character", "characters")}.`;
}

// For screen readers: once, when the text gets too long, not again at each key.
export function announceExcess(oldText, newText, maxLength) {
  if (oldText.length <= maxLength && newText.length > maxLength) {
    announce(describeExcess(newText, maxLength));
  }
}
