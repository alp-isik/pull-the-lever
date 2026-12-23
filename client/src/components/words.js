// Small pieces of a sentence.

// "a, b and c"
export function joinWords(words) {
  if (words.length < 2) {
    return words.join("");
  }
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

// "1 vote" or "3 votes"
export function countWord(number, one, many) {
  return `${number} ${number === 1 ? one : many}`;
}
