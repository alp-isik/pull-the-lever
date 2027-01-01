// What a person on a track does before the vote, because the question says it
// (client/src/components/scene/cast/acts.js).
import { expect, test } from "vitest";
import starterDilemmas from "../../server/src/db/dilemmas.json" with { type: "json" };
import { getAct } from "../src/components/scene/cast/acts.js";

test("the two who say they are the human, the brother and his husband, and the mom who shouts act, and nobody else", () => {
  const acting = starterDilemmas.filter(({ key }) => getAct(key) !== null);
  expect(acting.map(({ key }) => [key, getAct(key).sides, getAct(key).face])).toEqual([
    ["brother-or-husband", ["top", "bottom"], "crying"],
    ["who-is-human", ["top", "bottom"], "crying"],
    ["mom-shouts", ["bottom"], "scared"],
  ]);
});

test("the bubble has the words of the question", () => {
  const { text } = starterDilemmas.find(({ key }) => key === "mom-shouts");
  expect(text).toContain(`"${getAct("mom-shouts").shout}"`);
});

test("nobody acts in a question from the admin page, which has no key", () => {
  expect(getAct(null)).toBeNull();
});
