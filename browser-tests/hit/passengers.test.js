// The question with passengers: a pull derails the tram, and a tram of another city comes after it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, PASSENGERS } from "../../scripts/start-game.js";
import { voteAndPause } from "../helpers/steps.js";
import {
  blockVotes,
  findLandingProblems,
  findPlaceProblems,
  isInside,
  measureHit,
  openPlayPage,
  SCREENS,
  TRAM,
} from "./round.js";

// What shows of the tram and its passengers in the current round.
function getTramParts(page) {
  return page.evaluate(() => {
    const count = (selector) => window.scene.getShownBoxes(`.scene-round ${selector}`).length;
    return {
      trams: count(".scene-tram-picture") > 0 ? 1 : 0,
      wrecks: count(".scene-wreck"),
      onTheTrack: count('.scene-doll-knock[data-side="bottom"]'),
      dead: count(".scene-dead"),
    };
  });
}

test("passengers: a pull derails the tram, and only they die", async () => {
  for (const screen of SCREENS) {
    const others = { label: "3 people", people: 3 };
    const page = await openPlayPage({ side: "bottom", ...PASSENGERS, others, screen });
    await blockVotes(page);
    assert.deepEqual(await getTramParts(page), { trams: 1, wrecks: 0, onTheTrack: 0, dead: 0 });
    await voteAndPause(page, "bottom");
    const hit = await measureHit(page, "bottom");
    assert.deepEqual(await getTramParts(page), { trams: 0, wrecks: 1, onTheTrack: 0, dead: 2 });
    const { wreck, standing } = await page.evaluate(() => ({
      wreck: window.scene.getShownBoxes(".scene-round .scene-wreck image")[0],
      standing: window.scene.getDolls("top"),
    }));
    await page.context().close();

    assert.deepEqual(
      hit.deadDolls.map(({ name }) => name),
      ["untied/doll-6", "untied/doll-5"],
    );
    // They fly out of the tram, so nothing touches them.
    const landings = hit.landings.map((landing) => ({ ...landing, touchGap: 0 }));
    const places = { ...hit, others: [...hit.others.slice(0, -1), wreck] };
    assert.deepEqual([...findLandingProblems(landings), ...findPlaceProblems(places, screen)], []);
    assert.ok(isInside(wreck, hit.windowSize, screen), "the wreck lies outside the scene");
    assert.ok(wreck.bottom > hit.trackRows.bottom, "the wreck lies on the track");
    assert.equal(standing.length, 3);
    assert.ok(standing.every(({ opacity }) => opacity === 1));
  }
});

test("passengers: the tram that goes straight on hits the people on the main track", async () => {
  const page = await openPlayPage({
    side: "top",
    label: "3 people",
    people: 3,
    others: PASSENGERS,
  });
  await blockVotes(page);
  await voteAndPause(page, "top");
  const hit = await measureHit(page, "top");
  assert.deepEqual(await getTramParts(page), { trams: 1, wrecks: 0, onTheTrack: 0, dead: 3 });
  await page.context().close();
  assert.deepEqual([...findLandingProblems(hit.landings), ...findPlaceProblems(hit)], []);
});

test("passengers who lived sit down when the tram drives on", async () => {
  const page = await openPlayPage({ side: "bottom", ...PASSENGERS });
  await page.getByRole("button", { name: ANSWERS.top }).click();
  await page.getByRole("button", { name: /Next dilemma/ }).click();
  // How high they are over the lower edge of their windows, in px, when the share of the way down is done.
  const getHeightsAt = (share) =>
    page.locator(".scene-passengers-before .scene-passenger").evaluateAll(
      (passengers, share) =>
        passengers.map((passenger) => {
          const [way] = passenger.getAnimations();
          const { delay, duration } = way.effect.getComputedTiming();
          way.pause();
          way.currentTime = delay + share * duration;
          const { top } = passenger.getBoundingClientRect();
          const glass = passenger.parentElement.parentElement.querySelector(".scene-window-glass");
          return glass.getBoundingClientRect().bottom - top;
        }),
      share,
    );
  const isInWindow = (height) => height > 0;
  assert.equal((await getHeightsAt(0)).filter(isInWindow).length, 2);
  assert.equal((await getHeightsAt(1)).filter(isInWindow).length, 0);
  await page.context().close();
});

test("after a derail, nobody sits in the next tram", async () => {
  const page = await openPlayPage({ side: "bottom", ...PASSENGERS });
  await page.getByRole("button", { name: ANSWERS.bottom }).click();
  await page.getByRole("button", { name: /Next dilemma/ }).click();
  assert.equal(await page.locator(".scene-tram-move .scene-picture").count(), 0);
  await page.context().close();
});

// The cities of the pictures that match the selector, such as ["oslo"].
function getTramCities(page, selector) {
  return page.locator(selector).evaluateAll((images) => {
    const cities = images.map((image) => image.href.baseVal.match(/\/tram\/([a-z]+)\//)[1]);
    return [...new Set(cities)];
  });
}

test("after a derail, a tram of another city comes and stays, and the wreck keeps its city", async () => {
  const page = await openPlayPage({ side: "bottom", ...PASSENGERS });
  const shownTram = ".scene-round .scene-tram-picture";
  assert.deepEqual(await getTramCities(page, shownTram), [TRAM]);
  await page.getByRole("button", { name: ANSWERS.bottom }).click();
  await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
  assert.deepEqual(await getTramCities(page, shownTram), [TRAM]);
  await page.getByRole("button", { name: /Next dilemma/ }).click();
  const [nextTram] = await getTramCities(page, shownTram);
  assert.notEqual(nextTram, TRAM);
  const wreck = ".scene-round-before .scene-wreck .scene-sprite";
  assert.deepEqual(await getTramCities(page, wreck), [TRAM]);
  await page.reload();
  await page.getByRole("button", { name: ANSWERS.bottom }).waitFor();
  assert.deepEqual(await getTramCities(page, shownTram), [nextTram]);
  await page.context().close();
});
