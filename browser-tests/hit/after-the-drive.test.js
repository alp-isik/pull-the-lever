// After the drive: the edge of the scene never cuts through the player, and what the tram hit stays where it lies,
// also when the tram drives on.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, FIVE_PEOPLE, OTHER_SIDE } from "../../scripts/start-game.js";
import { blockVotes, openPlayPage, PASSENGERS, voteAndPause } from "./round.js";

// If the window has room for the player, the tram and the buffer stop after the drive. On a phone: phone.test.js.
const REST_SCREENS = [
  { screen: { width: 1280, height: 800 }, hasRoom: true },
  { screen: { width: 1280, height: 860 }, hasRoom: true },
  { screen: { width: 1440, height: 900 }, hasRoom: true },
  { screen: { width: 1920, height: 1080 }, hasRoom: true },
  { screen: { width: 1280, height: 1024 }, hasRoom: false },
  { screen: { width: 1280, height: 880 }, hasRoom: true },
  { screen: { width: 1280, height: 910 }, hasRoom: true },
  { screen: { width: 1280, height: 950 }, hasRoom: true },
  { screen: { width: 1280, height: 960 }, hasRoom: false },
  { screen: { width: 768, height: 1024 }, hasRoom: false },
];

for (const { screen, hasRoom } of REST_SCREENS) {
  const size = `${screen.width} x ${screen.height}`;
  test(`after the drive, the player shows ${hasRoom ? "whole" : "not at all"} on ${size}`, async () => {
    const rounds = [
      { side: "top", ...FIVE_PEOPLE },
      { side: "bottom", ...FIVE_PEOPLE },
      { side: "bottom", ...PASSENGERS },
    ];
    for (const round of rounds) {
      const page = await openPlayPage({ ...round, screen });
      await blockVotes(page);
      await voteAndPause(page, round.side);
      const { players, tram, width } = await page.evaluate(() => {
        const { scene } = window;
        scene.showTime(60_000);
        return {
          players: scene.getShownBoxes(".scene-round .scene-player-frame"),
          tram: scene.getShownBoxes(".scene-round .scene-tram-picture")[0],
          width: scene.getWindowSize().width,
        };
      });
      await page.context().close();
      assert.equal(players.length, 1);
      if (hasRoom) {
        assert.ok(players[0].left > 0);
        assert.ok(!tram || tram.right < width);
      } else {
        assert.ok(players[0].right < 0);
      }
    }
  });
}

// The browser's math moves a spot by up to about 0.0001 units, so a spot at exactly half a unit can
// round either way. Two spots are the same when they are this close.
const SPOT_NOISE = 0.01;

function assertSameSpots(actual, expected) {
  assert.equal(actual.length, expected.length);
  actual.forEach((spot, index) => {
    const distance = Math.hypot(...spot.map((value, axis) => value - expected[index][axis]));
    assert.ok(distance < SPOT_NOISE, `part ${index + 1} moved ${distance.toFixed(2)} units`);
  });
}

function assertSameDead(actual, expected) {
  assertSameSpots(
    actual.map(({ spot }) => spot),
    expected.map(({ spot }) => spot),
  );
  assert.ok(actual.every(({ opacity }) => opacity === 1));
}

// The dead dolls' places as [x, y, degrees], from the spot of the first doll on the other track, which stays where it
// is.
function getDeadSpots(page, side, round) {
  return page.evaluate(
    ([side, otherSide, round]) => {
      const { scene } = window;
      const start = scene.getFirstSpot(otherSide, round);
      return scene.getDeadDolls(side, round).map(({ x, y, degrees, opacity }) => ({
        spot: [x - start.x, y - start.y, degrees],
        opacity,
      }));
    },
    [side, OTHER_SIDE[side], round],
  );
}

// The answers work before the tram is there, so this waits for the end of the tram's way in.
function waitForArrival(page) {
  return page.waitForFunction(() =>
    document
      .querySelector(".scene-tram-move")
      .getAnimations()
      .every(({ playState }) => playState === "finished"),
  );
}

for (const side of ["top", "bottom"]) {
  test(`the dead dolls on the ${side} track stay where they landed`, async () => {
    const hit = { side, label: "5 people", people: 5 };
    const page = await openPlayPage(hit);
    await voteAndPause(page, side);
    await page.evaluate(() => window.scene.showTime(60_000));
    const atTheEnd = await getDeadSpots(page, side, "scene-round");
    assert.equal(atTheEnd.length, 5);
    assert.ok(atTheEnd.every(({ opacity }) => opacity === 1));

    await page.getByRole("button", { name: /Next dilemma/ }).click();
    await waitForArrival(page);
    assertSameDead(await getDeadSpots(page, side, "scene-round-before"), atTheEnd);
    await page.context().close();

    const calmPage = await openPlayPage({ ...hit, reducedMotion: "reduce" });
    await calmPage.getByRole("button", { name: ANSWERS[side] }).click();
    await calmPage.getByRole("button", { name: /Next dilemma/ }).waitFor();
    assertSameDead(await getDeadSpots(calmPage, side, "scene-round"), atTheEnd);
    await calmPage.context().close();
  });
}

// The waiting tram rocks a few units at first, so this measures it where it comes to rest.
function getTramAtRest(page) {
  return page.evaluate(() => {
    const { scene } = window;
    const tram = scene.getShownTram();
    const [rocking] = tram.closest(".tram-wait").getAnimations();
    rocking?.finish();
    return scene.getBox(tram);
  });
}

// Where everything that shows and matches the selector lies in a round, from the spot of the first
// doll on the main track.
function getRestSpots(page, round, selector) {
  return page.evaluate(
    ([round, selector]) => {
      const { scene } = window;
      const start = scene.getFirstSpot("top", round);
      const parts = selector.split(", ").map((part) => `.${round} ${part}`);
      const boxes = scene.getShownBoxes(parts.join(", "));
      return boxes.map((box) => [box.left - start.x, box.top - start.y]);
    },
    [round, selector],
  );
}

// label, people: on the lower track. left: what stays behind there, and how many parts it has.
const LEFT_BEHIND = [
  { label: "Your ex's car", people: 1, left: ".scene-thing-broken", count: 1 },
  { label: "Bag of money", people: 1, left: ".scene-thing-broken, .scene-note", count: 7 },
  { label: "You", people: 1, left: ".scene-dead, .scene-lever-alone", count: 2 },
  { ...PASSENGERS, left: ".scene-wreck, .scene-dead", count: 3 },
];

for (const { label, people, left, count } of LEFT_BEHIND) {
  test(`"${label}": what is left stays there, and the game goes on`, async () => {
    const hit = { side: "bottom", label, people };
    const freshPage = await openPlayPage(hit);
    const getPlayers = (page) =>
      page.evaluate(() => window.scene.getShownBoxes(".scene-player-frame"));
    const waitingTram = await getTramAtRest(freshPage);
    await freshPage.context().close();

    const page = await openPlayPage(hit);
    await voteAndPause(page, "bottom");
    await page.evaluate(() => window.scene.showTime(60_000));
    const atTheEnd = await getRestSpots(page, "scene-round", left);
    assert.equal(atTheEnd.length, count);

    const nextButton = page.getByRole("button", { name: /Next dilemma|See your results/ });
    await nextButton.click();
    await waitForArrival(page);
    // The upper track of the round before fades out on the way, but its dolls keep their place.
    // The lever fades out with the player.
    const stays = left.replace(", .scene-lever-alone", "");
    const stayed = await getRestSpots(page, "scene-round-before", stays);
    assertSameSpots(stayed, label === "You" ? atTheEnd.slice(0, 1) : atTheEnd);
    // A tram waits before the next turnout, and the player is there once.
    const nextTram = await getTramAtRest(page);
    for (const edge of ["left", "right", "top", "bottom"]) {
      assert.ok(Math.abs(nextTram[edge] - waitingTram[edge]) < 4, `the tram's ${edge}`);
    }
    assert.equal((await getPlayers(page)).length, 1);
    await page.getByRole("button", { name: ANSWERS.bottom }).click();
    await nextButton.waitFor();
    await page.context().close();

    const calmPage = await openPlayPage({ ...hit, reducedMotion: "reduce" });
    await calmPage.getByRole("button", { name: ANSWERS.bottom }).click();
    await calmPage.getByRole("button", { name: /Next dilemma/ }).waitFor();
    assertSameSpots(await getRestSpots(calmPage, "scene-round", left), atTheEnd);
    await calmPage.context().close();
  });
}
