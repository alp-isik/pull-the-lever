import { expect, test } from "vitest";
import { describeTrack } from "../src/components/play/trackWords.js";

test.each([
  ["5 people", "Kills 5 people"],
  ["Your mom", "Kills your mom"],
  ["1 rich CEO", "Kills 1 rich CEO"],
  ["CEO of a bank", "Kills CEO of a bank"],
  ["The kid he saved", "Kills the kid he saved"],
  ["You", "Kills you"],
  ["Your ex's car", "Wrecks your ex's car"],
  ["Bag of money", "Wrecks the bag of money"],
  ["1 bag of money", "Wrecks 1 bag of money"],
  ["Your robot", "Kills your robot"],
  ['"I\'m the human"', 'Kills whoever says "I\'m the human"'],
])("the label %s reads as: %s", (label, words) => {
  const { verb, target } = describeTrack(label);
  expect(`${verb} ${target}`).toBe(words);
});
