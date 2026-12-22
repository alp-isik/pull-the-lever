// From the vote to the hit the dolls look at the tram. After the first hit the others cry, or are in shock when the
// tram hit a thing or derailed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, OTHER_SIDE } from "../../scripts/start-game.js";
import {
  ALL_CHANGED_MS,
  assertRowChange,
  getFacesAt,
  getPictures,
  openPlayPage,
  PASSENGERS,
  recordPictures,
  voteAndFindHit,
  waitForFaces,
} from "./dolls.js";

test("at the vote the dolls in danger look from the player to the tram, until the hit", async () => {
  const page = await openPlayPage();
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  await recordPictures(page, "top");
  const firstHitMs = await voteAndFindHit(page, "top");
  assertRowChange(await page.evaluate(() => window.seenPictures), "scared", "watching");
  assert.equal((await getFacesAt(page, firstHitMs - 10)).top, "watching");
  await page.context().close();
});

for (const side of ["top", "bottom"]) {
  test(`after a vote for the ${side} track, the others cry from the first hit`, async () => {
    const page = await openPlayPage();
    const firstHitMs = await voteAndFindHit(page, side);
    const standing = OTHER_SIDE[side];
    assert.deepEqual(await getFacesAt(page, firstHitMs - 10), {
      [side]: "watching",
      [standing]: "calm",
    });
    // The first of the others cries at once, and a moment later all of them.
    await getFacesAt(page, firstHitMs + 10);
    const reaction = await getPictures(page, standing);
    assert.deepEqual(reaction, ["crying", "calm", "calm", "calm", "calm"]);
    assert.deepEqual(await getFacesAt(page, firstHitMs + ALL_CHANGED_MS), {
      [side]: "watching",
      [standing]: "crying",
    });
    await page.context().close();
  });
}

// Who or what the tram hits after "Pull it", and the face of the people on the main track then.
const REACTIONS = [
  [{ label: "Your ex's car", people: 1 }, "scared"],
  [{ label: "Bag of money", people: 1 }, "scared"],
  [PASSENGERS, "scared"],
  [{ label: "Your dog", people: 1 }, "crying"],
  [{ label: "You", people: 1 }, "crying"],
];

for (const [bottom, face] of REACTIONS) {
  test(`after the hit of "${bottom.label}", the others are ${face}`, async () => {
    const page = await openPlayPage({ bottom });
    const firstHitMs = await voteAndFindHit(page, "bottom");
    assert.equal((await getFacesAt(page, firstHitMs - 10)).top, "calm");
    assert.equal((await getFacesAt(page, firstHitMs + ALL_CHANGED_MS)).top, face);
    assert.equal((await getFacesAt(page, 60_000)).top, face);
    await page.context().close();
  });
}
