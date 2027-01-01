// A vote while the waiting tram still rocks: the tram glides from there to its place, and never jumps.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PHONE, WIDE_LAPTOP } from "../helpers/screens.js";
import { getAnswer } from "../helpers/steps.js";
import { blockVotes, openPlayPage } from "./round.js";

// Two places of the tram are the same when they are this close, in px.
const SAME = 0.1;

// Holds the tram at the furthest point of its first rock, votes, and holds the drive at its start. Returns where the
// left side of the tram is, in px: at rest, at the vote, and then at the start, in the middle and at the end of its glide.
function voteInRock(page, side) {
  return getAnswer(page, side).evaluate(async (answer) => {
    const group = document.querySelector(".scene-tram > g");
    const getLeft = () => window.scene.getShownTram().getBoundingClientRect().left;
    const [rock] = group.getAnimations();
    rock.pause();
    rock.currentTime = 0;
    const rest = getLeft();
    rock.currentTime = rock.effect.getTiming().duration / 2;
    const vote = getLeft();

    answer.click();
    while (!document.querySelector(".scene-tram-move").getAnimations().length) {
      await new Promise((resolve) => setTimeout(resolve));
    }
    const motions = document.getAnimations();
    motions.forEach((motion) => motion.pause());
    const [glide] = group.getAnimations();
    const getLeftAt = (share) => {
      motions.forEach((motion) => {
        motion.currentTime = 0;
      });
      if (glide) {
        glide.currentTime = glide.effect.getTiming().duration * share;
      }
      return getLeft();
    };
    return { rest, vote, start: getLeftAt(0), middle: getLeftAt(0.5), end: getLeftAt(1) };
  });
}

for (const screen of [WIDE_LAPTOP, PHONE]) {
  for (const side of ["top", "bottom"]) {
    test(`a vote in a rock does not move the tram at once: ${side}, ${screen.width} px wide`, async () => {
      const page = await openPlayPage({ side, label: "5 people", people: 5, screen });
      await blockVotes(page);
      const { rest, vote, start, middle, end } = await voteInRock(page, side);
      await page.context().close();
      assert.ok(vote - rest > 2, "the tram rocks");
      assert.ok(Math.abs(start - vote) < SAME, `it jumps ${(start - vote).toFixed(1)} px`);
      assert.ok(middle < vote && middle > rest, "it glides");
      assert.ok(Math.abs(end - rest) < SAME, "it ends at its place");
    });
  }
}

test("a rewind brings the tram back to its place, also after a vote in a rock", async () => {
  const page = await openPlayPage({ side: "top", label: "5 people", people: 5 });
  const { rest } = await voteInRock(page, "top");
  await page.evaluate(() => document.getAnimations().forEach((motion) => motion.play()));
  await page.getByRole("button", { name: /Rewind/ }).click();
  const back = await page.evaluate(async () => {
    const tram = document.querySelector(".scene-tram-move");
    const getDrive = () => tram.getAnimations()[0];
    while (getDrive()?.effect.getTiming().direction !== "reverse") {
      await new Promise((resolve) => setTimeout(resolve));
    }
    const motions = document.getAnimations();
    motions.forEach((motion) => motion.pause());
    for (const motion of motions) {
      const { endTime } = motion.effect.getComputedTiming();
      if (Number.isFinite(endTime) && motion.effect.getTiming().direction === "reverse") {
        motion.currentTime = endTime;
      }
    }
    return window.scene.getShownTram().getBoundingClientRect().left;
  });
  await page.context().close();
  assert.ok(Math.abs(back - rest) < SAME, `it ends ${(back - rest).toFixed(1)} px from its place`);
});

test("with reduced motion the waiting tram stands still, and a vote starts no glide", async () => {
  const page = await openPlayPage({
    side: "top",
    label: "5 people",
    people: 5,
    reducedMotion: "reduce",
  });
  const countMotions = () =>
    page.evaluate(() => document.querySelector(".scene-tram > g").getAnimations().length);
  assert.equal(await countMotions(), 0);
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
  assert.equal(await countMotions(), 0);
  await page.context().close();
});
