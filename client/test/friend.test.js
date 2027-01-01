// The link that compares two players: what it holds, how two games are compared, and the words for it.
import { describe, expect, test } from "vitest";
import starterDilemmas from "../../server/src/db/dilemmas.json" with { type: "json" };
import { compareAnswers, findFights } from "../src/components/friend/compare.js";
import { getAnswers, makeFriendPath, readFriendLink } from "../src/components/friend/friendLink.js";
import {
  commentAgreement,
  describeAgreement,
  describeBothHits,
  describeSide,
  judgeFight,
} from "../src/components/friend/friendTexts.js";
import { LINK_KEYS } from "../src/components/friend/linkKeys.js";

const LEAVE = 0;
const PULL = 1;

// Every starter dilemma that was ever in the game, in the order of LINK_KEYS, with what lies on its tracks. Links in old
// chats count on it. For a new dilemma: add its key at the end of LINK_KEYS, and its line at the end here. Never
// change or remove a line: a dilemma with other tracks is another question, so it gets a new key.
const EVERY_QUESTION = [
  "classic: 5 people | 1 person",
  "old-lady-or-baby: 1 old lady | 1 baby",
  "grandma-or-baby: Your grandma | 1 baby",
  "three-or-three: 3 strangers | 3 strangers",
  "workers-or-prisoners: 3 workers | 3 prisoners",
  "homeless-or-ceo: 1 homeless man | 1 rich CEO",
  "workers-or-teenager: 2 workers | 1 teenager",
  "helpers-or-scientist: 3 helpers | 1 scientist",
  "family-or-strangers: Family of 3 | 5 strangers",
  "influencers-or-worker: 3 influencers | 1 worker",
  "strangers-or-dog: 2 strangers | Your dog",
  "stranger-or-money: 1 stranger | Bag of money",
  "stranger-or-car: 1 stranger | Your ex's car",
  "stranger-or-boss: 1 stranger | Your boss",
  "nobody-knows: 2 people | 1 person",
  "one-begs: 4 people | 1 who begs",
  "strangers-or-mom: 5 strangers | Your mom",
  "mom-shouts: 5 strangers | Your mom",
  "derail: 3 people | 2 passengers",
  "classic-again: 5 people | 1 person",
  "you-on-the-track: 5 strangers | You",
  "robber-or-boss: 1 robber | Your boss",
  "firefighter-or-kid: 1 firefighter | The kid he saved",
  "ex-or-car: Your ex | Your ex's car",
  "brother-or-husband: Your brother | His husband",
  "dogs-or-hater: 5 dogs | 1 dog hater",
  "stranger-or-robot-mom: 1 stranger | Your robot",
  "mom-or-robot-mom: Her real mom | Your robot",
  "hunters-or-robot: 2 robot hunters | 1 free robot",
  'who-is-human: "I\'m the human" | "I\'m the human"',
];

describe("the dilemmas a link knows", () => {
  test("every starter dilemma has its place, and an old one keeps it", () => {
    expect(LINK_KEYS).toEqual(EVERY_QUESTION.map((line) => line.split(":")[0]));
    const starters = starterDilemmas.map(
      ({ key, doNothing, pullTheLever }) =>
        `${key}: ${doNothing.trackLabel} | ${pullTheLever.trackLabel}`,
    );
    expect(starters.filter((line) => !EVERY_QUESTION.includes(line))).toEqual([]);
  });
});

function answerAll(position, changes = {}) {
  return new Map(LINK_KEYS.map((key) => [key, changes[key] ?? position]));
}

const readPath = (path) => readFriendLink(path.slice(path.indexOf("#")));

describe("the link", () => {
  test("a link that a player sent before still gives the same answers", () => {
    // The first letter is the number of letters with answers, and the last two check the others.
    // The first game had the 21 dilemmas at the start of LINK_KEYS.
    const firstGame = new Map([...answerAll(LEAVE)].slice(0, 21));
    // Three answers in a letter: "Leave it" is 1, 3 or 9, and "Pull it" twice that. So "d" is 13: three times "Leave it".
    expect(readFriendLink("#ask=7dddddddn4")).toEqual({
      kind: "ask",
      answers: firstGame,
    });
    // 7 is 1 + 2 * 3: "Leave it", then "Pull it", then no answer.
    expect(readFriendLink("#back=77000000cj")).toEqual({
      kind: "back",
      answers: new Map([
        ["classic", LEAVE],
        ["old-lady-or-baby", PULL],
      ]),
    });
  });

  test("every answer comes back, also of a game with dilemmas that have no key", () => {
    const picks = [
      { key: "classic", pickedPosition: PULL },
      { key: null, pickedPosition: PULL },
      { key: "mom-shouts", pickedPosition: LEAVE },
      { key: "you-on-the-track", pickedPosition: PULL },
    ];
    const path = makeFriendPath("ask", getAnswers(picks));
    expect(path).toMatch(/^\/friend#ask=[0-9a-q]{13}$/);
    expect(readPath(path)).toEqual({
      kind: "ask",
      answers: new Map([
        ["classic", PULL],
        ["mom-shouts", LEAVE],
        ["you-on-the-track", PULL],
      ]),
    });
  });

  test("a sign that a chat puts behind the link does not break it", () => {
    const path = makeFriendPath("ask", answerAll(PULL));
    expect(readPath(`${path}.`)?.answers).toEqual(answerAll(PULL));
    expect(readPath(`${path}&x=1`)?.answers).toEqual(answerAll(PULL));
  });

  // A check alone would let a few of these 5000 cut links through.
  test("no cut of any link gets through", () => {
    const cuts = Array.from({ length: 500 }, (_, game) => {
      const answers = new Map(LINK_KEYS.map((key, index) => [key, (game >> (index % 9)) & 1]));
      const hash = makeFriendPath("ask", answers).slice("/friend".length);
      return Array.from({ length: 10 }, (_, letters) => hash.slice(0, -1 - letters));
    }).flat();
    expect(cuts.filter((cut) => readFriendLink(cut) !== null)).toEqual([]);
  });

  test("a link that is cut, changed or made up is no link", () => {
    const answers = answerAll(LEAVE, { classic: PULL, "mom-shouts": PULL });
    const hash = makeFriendPath("ask", answers).slice("/friend".length);
    const letters = hash.slice("#ask=".length);
    for (let index = 0; index < letters.length; index += 1) {
      const cut = letters.slice(0, index);
      const wrong = letters[index] === "b" ? "c" : "b";
      expect(readFriendLink(`#ask=${cut}`), `cut at ${index}`).toBeNull();
      expect(
        readFriendLink(`#ask=${cut}${wrong}${letters.slice(index + 1)}`),
        `another letter at ${index}`,
      ).toBeNull();
    }
    for (const madeUp of ["", "#", "#ask=", "#ask=0", "#ask=00", "#hello", `#like=${letters}`]) {
      expect(readFriendLink(madeUp), madeUp).toBeNull();
    }
    expect(readPath(makeFriendPath("ask", new Map())), "no answers").toBeNull();
  });
});

describe("two games", () => {
  test("only the dilemmas that both answered count", () => {
    const mine = new Map([
      ["classic", PULL],
      ["derail", LEAVE],
      ["mom-shouts", PULL],
    ]);
    const theirs = new Map([
      ["classic", PULL],
      ["derail", PULL],
      ["one-begs", PULL],
    ]);
    expect(compareAnswers(mine, theirs)).toEqual({ total: 2, agreed: 1 });
    expect(compareAnswers(theirs, mine)).toEqual({ total: 2, agreed: 1 });
    expect(describeAgreement({ total: 2, agreed: 1 })).toBe("You agree on 1 of 2.");
  });

  // The list and the summary as the API sends them. rows: [key, label, label, picked position, percent].
  function makeGame(rows) {
    const dilemmas = rows.map(([key, top, bottom], index) => ({
      id: index + 1,
      key,
      options: [
        { position: 0, trackLabel: top },
        { position: 1, trackLabel: bottom },
      ],
    }));
    const picks = rows.map(([key, , , pickedPosition, agreePercent], index) => ({
      ...{ dilemmaId: index + 1, key, pickedPosition, agreePercent },
      category: agreePercent === null ? "notEnoughData" : "mainstream",
    }));
    return [dilemmas, picks];
  }
  const findKeys = (rows, theirs) =>
    findFights(...makeGame(rows), new Map(theirs)).map(({ dilemma }) => dilemma.key);

  test("the biggest fights: your own people first, then where one of the two is the most alone", () => {
    const rows = [
      ["a", "5 people", "1 person", PULL, 90],
      ["b", "2 people", "Your mom", LEAVE, 60],
      ["c", "1 stranger", "Your ex's car", LEAVE, 4],
      ["d", "3 people", "2 people", PULL, 55],
      ["agreed", "1 old lady", "Your dog", PULL, 99],
      [null, "1 cat", "Your cat", PULL, 99],
      ["not theirs", "1 stranger", "You", PULL, 99],
    ];
    const theirs = [
      ["a", LEAVE],
      ["b", PULL],
      ["c", PULL],
      ["d", LEAVE],
      ["agreed", PULL],
    ];
    expect(findKeys(rows, theirs)).toEqual(["c", "b", "a", "d"]);
  });

  test("the same two tracks twice are one fight, as long as there is another one", () => {
    const rows = [
      ["mom", "5 strangers", "Your mom", LEAVE, 90],
      ["mom again", "5 strangers", "Your mom", LEAVE, 80],
      ["a", "2 people", "1 person", LEAVE, 60],
      ["b", "3 people", "1 person", LEAVE, null],
    ];
    const theirs = rows.map(([key]) => [key, PULL]);
    expect(findKeys(rows, theirs)).toEqual(["mom", "a", "b", "mom again"]);
    expect(findKeys(rows.slice(0, 2), theirs)).toEqual(["mom", "mom again"]);
  });

  test("two who agree on everything have no fights", () => {
    expect(findKeys([["a", "5 people", "1 person", PULL, 90]], [["a", PULL]])).toEqual([]);
  });
});

describe("the words", () => {
  const describeBoth = (top, bottom, position = PULL) => {
    const options = [
      { position: 0, trackLabel: top },
      { position: 1, trackLabel: bottom },
    ];
    return [describeSide(options, position, false), describeSide(options, 1 - position, true)];
  };

  test("each side says who was hit and who lives", () => {
    expect(describeBoth("5 strangers", "Your mom", LEAVE)).toEqual([
      "You hit the 5 strangers to save your mom.",
      "Your friend hit their mom to save the 5 strangers.",
    ]);
    expect(describeBoth("5 strangers", "You")).toEqual([
      "You hit yourself to save the 5 strangers.",
      "Your friend hit the 5 strangers to save themselves.",
    ]);
    expect(describeBoth("1 stranger", "Your ex's car", LEAVE)).toEqual([
      "You hit the stranger to save your ex's car.",
      "Your friend hit their ex's car to save the stranger.",
    ]);
    expect(describeBoth("3 strangers", "3 strangers")).toEqual([
      "You hit the 3 strangers to save the other 3 strangers.",
      "Your friend hit the 3 strangers to save the other 3 strangers.",
    ]);
    expect(describeBoth('"I\'m the human"', '"I\'m the human"')[0]).toBe(
      'You hit the one who said "I\'m the human" to save the other one who said "I\'m the human".',
    );
    expect(describeBoth("4 people", "1 who begs")[0]).toBe(
      "You hit the one who begs to save the 4 people.",
    );
    expect(describeBoth("Family of 3", "1 rich CEO")[0]).toBe(
      "You hit the rich CEO to save the family of 3.",
    );
    expect(describeBoth("CEOs", "His husband")[0]).toBe("You hit his husband to save the CEOs.");
  });

  test("nobody mixes up whose husband it is, or who saved whom", () => {
    expect(describeBoth("Your brother", "His husband", LEAVE)).toEqual([
      "You hit your brother to save his husband.",
      "Your friend hit their brother's husband to save their brother.",
    ]);
    expect(describeBoth("Your brother", "His husband")).toEqual([
      "You hit your brother's husband to save your brother.",
      "Your friend hit their brother to save his husband.",
    ]);
    expect(describeBoth("1 firefighter", "The kid he saved")).toEqual([
      "You hit the kid to save the firefighter.",
      "Your friend hit the firefighter to save the kid.",
    ]);
    expect(describeBoth("Your ex", "Your ex's car", LEAVE)).toEqual([
      "You hit your ex to save your ex's car.",
      "Your friend hit their ex's car to save their ex.",
    ]);
    expect(describeBoth("1 robber", "Your boss")).toEqual([
      "You hit your boss to save the robber.",
      "Your friend hit the robber to save their boss.",
    ]);
    expect(describeBoth("5 dogs", "1 dog hater")).toEqual([
      "You hit the dog hater to save the 5 dogs.",
      "Your friend hit the 5 dogs to save the dog hater.",
    ]);
  });

  test("the short line of a difference says whom each of the two hit", () => {
    const describeShort = (top, bottom, position = PULL) =>
      describeBothHits(
        [
          { position: 0, trackLabel: top },
          { position: 1, trackLabel: bottom },
        ],
        position,
      );
    expect(describeShort("5 strangers", "Your mom")).toBe(
      "You hit your mom. Your friend hit the 5 strangers.",
    );
    expect(describeShort("5 strangers", "You", LEAVE)).toBe(
      "You hit the 5 strangers. Your friend hit themselves.",
    );
    expect(describeShort("3 strangers", "3 strangers")).toBe(
      "You hit the 3 strangers. Your friend hit the other 3 strangers.",
    );
    expect(describeShort("Your brother", "His husband")).toBe(
      "You hit your brother's husband. Your friend hit their brother.",
    );
    expect(describeShort("Your brother", "His husband", LEAVE)).toBe(
      "You hit your brother. Your friend hit their brother's husband.",
    );
  });

  test("the other players take a side, and both friends read the same", () => {
    const pick = { category: "mainstream", agreePercent: 81, agreeVotes: 81, totalVotes: 100 };
    expect(judgeFight(pick, 0)).toMatch(/^81% of people are with you\./);
    const other = { category: "hotTake", agreePercent: 19, agreeVotes: 19, totalVotes: 100 };
    expect(judgeFight(other, 0)).toMatch(/^81% of people are with your friend\./);
    const alone = { category: "hotTake", agreePercent: 0, agreeVotes: 1, totalVotes: 300 };
    expect(judgeFight(alone, 2)).toMatch(/^More than 99% of people are with your friend\./);
    expect(judgeFight({ ...pick, category: "closeCall", agreePercent: 50 }, 1)).toMatch(/split/);
    expect(judgeFight({ ...pick, category: "notEnoughData" }, 1)).toMatch(/^Too few people/);
  });

  test("the comment fits how much the two agree", () => {
    const comments = [20, 19, 13, 6, 2, 0].map((agreed) =>
      commentAgreement({ agreed, total: 20 }, "back"),
    );
    expect(new Set(comments).size).toBe(6);
    expect(commentAgreement({ agreed: 20, total: 20 }, "ask")).toMatch(/your own link/);
    expect(commentAgreement({ agreed: 2, total: 4 }, "ask")).toBeNull();
  });
});
