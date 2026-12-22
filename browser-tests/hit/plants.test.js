// No plant in the grass is ever under a part of the scene, in any kind of round.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  OTHER_SIDE,
  toTrack,
  updateDilemma,
  voteLimit,
  waitForPictures,
} from "../../scripts/start-game.js";
import { addMeasures } from "../helpers/scene-measures.js";
import { FRAME_MS, LAPTOP, openPlayPage, secondDilemma } from "./round.js";

// The rounds that put something on every place of the grass that can get something: each kind of
// thing on both tracks, the player on the track, and the passengers of a tram that derails.
const FIVE_PASSENGERS = { label: "5 passengers", people: 5 };
const GRASS_ROUNDS = [
  { side: "top", ...FIVE_PEOPLE },
  { side: "bottom", ...FIVE_PEOPLE },
  { side: "bottom", label: "You", people: 1 },
  { side: "top", ...FIVE_PEOPLE, others: { label: "You", people: 1 } },
  { side: "top", label: "Your ex's car", people: 1 },
  { side: "bottom", label: "Your ex's car", people: 1 },
  { side: "top", label: "Bag of money", people: 1 },
  { side: "bottom", label: "Bag of money", people: 1 },
  { side: "bottom", ...FIVE_PASSENGERS },
  { side: "top", ...FIVE_PEOPLE, others: FIVE_PASSENGERS },
];

// Starts a drive with a click, and returns the plants that a part of the scene lies on in any frame
// of it. Then the drive stays as it ended, so the next one starts from there.
async function driveAndFindCoveredPlants(page, button) {
  await button.click();
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .some(
        ({ effect, playState }) =>
          playState === "running" && effect.target.matches(".scene-tram-move"),
      ),
  );
  // The next dilemma has a new stage.
  await page.evaluate(addMeasures);
  await page.evaluate(() => window.scene.pause());
  // A picture draws nothing until it is decoded, such as a dead doll that starts to load at the vote.
  await page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll(".scene-stage image[href]")].map((image) => image.decode()),
    ),
  );
  const covered = await page.evaluate(
    (frameMs) => window.scene.findCoveredPlantsInDrive(frameMs),
    FRAME_MS,
  );
  await page.evaluate(() => window.scene.endDrive());
  return covered;
}

// Each tile has its own plants (plantSpots.js), so the round is the same on 3 dilemmas, one for each tile.
let thirdDilemma;

// Each staging of the scene has plants of its own.
async function findCoveredPlants(screen) {
  thirdDilemma ??= await createDilemma("Third?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
  for (const round of GRASS_ROUNDS) {
    const tracks = { [round.side]: round, [OTHER_SIDE[round.side]]: round.others ?? FIVE_PEOPLE };
    for (const { id, text } of [secondDilemma, thirdDilemma]) {
      await updateDilemma(id, text, toTrack(tracks.top), toTrack(tracks.bottom));
    }
    // 3 votes for each round, faster than a player.
    await voteLimit.resetKey("127.0.0.1");
    const page = await openPlayPage({ ...round, screen });
    const covered = await page.evaluate(() => window.scene.getCoveredPlants());
    for (let tile = 0; tile < 3; tile++) {
      const answer = page.getByRole("button", { name: ANSWERS[round.side] });
      covered.push(...(await driveAndFindCoveredPlants(page, answer)));
      if (tile < 2) {
        // The drive on to the next tile, also with the next tram after a derail.
        const next = page.getByRole("button", { name: /Next dilemma/ });
        covered.push(...(await driveAndFindCoveredPlants(page, next)));
        await waitForPictures(page);
      }
    }
    await page.context().close();
    assert.deepEqual(covered, [], `${round.side}: ${round.label}`);
  }
}

test("no plant in the grass is ever under the tram, a doll, a thing or the player", () =>
  findCoveredPlants(LAPTOP));

test("no plant in the grass is ever under them on a phone", () =>
  findCoveredPlants({ width: 412, height: 915 }));
