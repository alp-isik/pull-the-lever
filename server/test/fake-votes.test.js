// The fake demo votes of npm run seed:votes: each dilemma's split stays near its target share,
// and early dilemmas get more votes than late ones.
import { describe, expect, test } from "vitest";
import { pickFakeVoteCounts } from "../src/db/fake-vote-counts.js";
import starterDilemmas from "../src/db/dilemmas.json" with { type: "json" };
import voteTargets from "../src/db/fake-vote-targets.json" with { type: "json" };

// The share may drift 4 points from its target, and rounding to whole votes adds a little.
const MAX_SHARE_DRIFT_POINTS = 5;
// About 1500 votes on the first dilemma and about 300 on the last, each up to 10% off.
const FIRST_TOTAL = { min: 1350, max: 1650 };
const LAST_TOTAL = { min: 270, max: 330 };

// The lowest, middle and highest draws, then many real ones.
const fixedDraws = [() => 0, () => 0.5, () => 0.999999];
const allDraws = [...fixedDraws, ...Array.from({ length: 200 }, () => Math.random)];

function pullShare(counts) {
  return (counts.pullTheLever / (counts.doNothing + counts.pullTheLever)) * 100;
}

describe("fake vote targets", () => {
  test("every starter dilemma has a target, and every target a starter dilemma", () => {
    const starterTexts = starterDilemmas.map((dilemma) => dilemma.text);
    const targetTexts = voteTargets.map((target) => target.text);
    expect(targetTexts).toEqual(starterTexts);
  });

  test("every target is a share from 0 to 100 with a source", () => {
    for (const target of voteTargets) {
      expect(target.pullTheLeverPercent).toBeGreaterThanOrEqual(0);
      expect(target.pullTheLeverPercent).toBeLessThanOrEqual(100);
      expect(target.source).not.toBe("");
    }
  });
});

describe("pickFakeVoteCounts", () => {
  test("each dilemma's share stays within 5 points of its target", () => {
    voteTargets.forEach((target, index) => {
      for (const random of allDraws) {
        const counts = pickFakeVoteCounts(
          target.pullTheLeverPercent,
          index,
          voteTargets.length,
          random,
        );
        const drift = Math.abs(pullShare(counts) - target.pullTheLeverPercent);
        expect(drift).toBeLessThanOrEqual(MAX_SHARE_DRIFT_POINTS);
      }
    });
  });

  test("the first dilemma gets about 1500 votes and the last about 300", () => {
    const lastIndex = voteTargets.length - 1;
    for (const random of allDraws) {
      const first = pickFakeVoteCounts(50, 0, voteTargets.length, random);
      const last = pickFakeVoteCounts(50, lastIndex, voteTargets.length, random);
      const firstTotal = first.doNothing + first.pullTheLever;
      const lastTotal = last.doNothing + last.pullTheLever;
      expect(firstTotal).toBeGreaterThanOrEqual(FIRST_TOTAL.min);
      expect(firstTotal).toBeLessThanOrEqual(FIRST_TOTAL.max);
      expect(lastTotal).toBeGreaterThanOrEqual(LAST_TOTAL.min);
      expect(lastTotal).toBeLessThanOrEqual(LAST_TOTAL.max);
    }
  });

  test("every total lies between the lowest last and the highest first total", () => {
    for (let index = 0; index < voteTargets.length; index += 1) {
      for (const random of allDraws) {
        const counts = pickFakeVoteCounts(50, index, voteTargets.length, random);
        const total = counts.doNothing + counts.pullTheLever;
        expect(total).toBeGreaterThanOrEqual(LAST_TOTAL.min);
        expect(total).toBeLessThanOrEqual(FIRST_TOTAL.max);
      }
    }
  });

  test("a target at 0 or 100 never gives a negative count", () => {
    for (const percent of [0, 100]) {
      for (const random of fixedDraws) {
        const counts = pickFakeVoteCounts(percent, 0, 1, random);
        expect(counts.doNothing).toBeGreaterThanOrEqual(0);
        expect(counts.pullTheLever).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
