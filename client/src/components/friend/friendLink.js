// A link that holds the answers of a player, such as "/friend#ask=9epdhmepd80b": 3 answers in each letter. The letter before them
// says how many there are, and the 2 letters behind them check the others. The part after the # stays in the browser: it never goes to the server.
// Plain JavaScript without React, so the tests can run it without a browser.
import { pagePaths } from "../../../../shared/pagePaths.js";
import { LINK_KEYS } from "./linkKeys.js";

// ask: the player asks a friend to play. back: the friend sends the own answers back.
const LINK_PATTERN = /^#(ask|back)=([0-9a-q]+)\b/;

// The digit of one answer: 0 is no answer, 1 is "Leave it" (position 0) and 2 is "Pull it" (position 1).
// Three of them make one letter, a digit in base 27: 0 to 9 and a to q.
const DIGITS = 3;
const ANSWERS_PER_LETTER = 3;
const BASE = DIGITS ** ANSWERS_PER_LETTER;
const CHECK_LETTERS = 2;

// A letter that is wrong or in another place gives another check.
function getCheckLetters(letters) {
  const sum = [...letters].reduce(
    (total, letter) => (total * 31 + parseInt(letter, BASE) + 1) % BASE ** CHECK_LETTERS,
    0,
  );
  return sum.toString(BASE).padStart(CHECK_LETTERS, "0");
}

// A chat can cut a link. The check alone lets 1 of 729 cut links through, and the number of letters lets none through.
function addChecks(letters) {
  const counted = (letters.length % BASE).toString(BASE) + letters;
  return counted + getCheckLetters(counted);
}

// The answers of a player by the key of the dilemma, as the position of the picked option. A dilemma from the admin
// form has no key, so no link can say which one it is.
// picks: from the summary, each with key and pickedPosition.
export function getAnswers(picks) {
  return new Map(
    picks
      .filter(({ key }) => LINK_KEYS.includes(key))
      .map(({ key, pickedPosition }) => [key, pickedPosition]),
  );
}

// kind: "ask" or "back". answers: from getAnswers. Returns the path with the answers.
export function makeFriendPath(kind, answers) {
  const digits = LINK_KEYS.map((key) => (answers.has(key) ? answers.get(key) + 1 : 0));
  let letters = "";
  for (let start = 0; start < digits.length; start += ANSWERS_PER_LETTER) {
    const [first, second = 0, third = 0] = digits.slice(start, start + ANSWERS_PER_LETTER);
    letters += (first + second * DIGITS + third * DIGITS ** 2).toString(BASE);
  }
  return `${pagePaths.friend}#${kind}=${addChecks(letters)}`;
}

// hash: of the address, with its "#". Returns { kind, answers }, or null when it is not a whole link of the game.
export function readFriendLink(hash) {
  const [, kind, code] = hash.match(LINK_PATTERN) ?? [];
  if (!code) {
    return null;
  }
  const letters = code.slice(1, -CHECK_LETTERS);
  if (addChecks(letters) !== code) {
    return null;
  }
  const digits = [...letters].flatMap((letter) => {
    const value = parseInt(letter, BASE);
    return [value % DIGITS, Math.floor(value / DIGITS) % DIGITS, Math.floor(value / DIGITS ** 2)];
  });
  const answers = new Map();
  digits.forEach((digit, index) => {
    // A link from a newer version of the game can have more dilemmas than this one knows.
    if (digit > 0 && index < LINK_KEYS.length) {
      answers.set(LINK_KEYS[index], digit - 1);
    }
  });
  return answers.size > 0 ? { kind, answers } : null;
}
