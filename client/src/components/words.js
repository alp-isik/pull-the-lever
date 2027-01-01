// Small pieces of a sentence.

// "a, b and c"
export function joinWords(words) {
  if (words.length < 2) {
    return words.join("");
  }
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

// The label of a track in the middle of a sentence: "Your mom" is "your mom", and "CEO" keeps its big letters.
export function startSmall(label) {
  return label.replace(/^[A-Z](?![A-Z])/, (letter) => letter.toLowerCase());
}

// "1 vote" or "3 votes"
export function countWord(number, one, many) {
  return `${number} ${number === 1 ? one : many}`;
}
