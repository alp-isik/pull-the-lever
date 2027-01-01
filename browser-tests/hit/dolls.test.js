// The hit of every kind of doll, on both tracks and on 5 screen sizes, and of the player on the track.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIVE_PEOPLE } from "../../scripts/start-game.js";
import { PHONE } from "../helpers/screens.js";
import { voteAndPause } from "../helpers/steps.js";
import {
  blockVotes,
  findLandingProblems,
  findPlaceProblems,
  measureHit,
  openPlayPage,
  SCREENS,
} from "./round.js";

// Every kind of doll a label can name, and the groups of different dolls, from left to right. The
// plain dolls come from "1 person" and "5 people".
const ROLES = [
  ["The man who tied them", "villain"],
  ["5 railway workers", "worker"],
  ["5 selfie-takers", "selfie"],
  ["5 children", "child"],
  ["5 murderers", "prisoner"],
  ["5 bank robbers", "robber"],
  ["5 surgeons", "surgeon"],
  ["5 cancer scientists", "scientist"],
  ["5 aged 90", "old"],
  ["A pregnant woman", "pregnant"],
  ["Your mother", "mother"],
  ["5 babies", "baby"],
  ["5 teenagers", "teenager"],
  ["5 teachers", "teacher"],
  ["5 nurses", "nurse"],
  ["5 firefighters", "firefighter"],
  ["1 homeless man", "homeless"],
  ["1 rich CEO", "ceo"],
  ["Your boss", "boss"],
  ["Your grandma", "grandma"],
  ["Your dad", "dad"],
  ["Your dog", "dog"],
  ["1 who begs", "beggar"],
  ["5 helpers", "teacher", "nurse", "firefighter", "teacher", "nurse"],
  ["5 influencers", "influencer-1", "influencer-2", "influencer-3", "influencer-1", "influencer-2"],
  ["Family of 5", "selfie", "child", "dad", "child", "child"],
];

for (const screen of SCREENS) {
  for (const side of ["top", "bottom"]) {
    for (const people of [1, 2, 3, 4, 5]) {
      test(`${people} hit on the ${side} track, ${screen.width} x ${screen.height}`, async () => {
        const label = people === 1 ? "1 person" : `${people} people`;
        const page = await openPlayPage({ side, label, people, screen });
        await voteAndPause(page, side);
        const hit = await measureHit(page, side);
        await page.context().close();

        assert.equal(hit.landings.length, people);
        const problems = [...findLandingProblems(hit.landings), ...findPlaceProblems(hit, screen)];
        assert.deepEqual(problems, []);
      });
    }
  }
}

// Checks that these dolls, from left to right, land as their own dead dolls.
async function checkRoles({ roles, ...options }) {
  const page = await openPlayPage({ ...options, people: roles.length });
  await blockVotes(page);
  await voteAndPause(page, options.side);
  const hit = await measureHit(page, options.side);
  await page.context().close();

  const names = hit.deadDolls.map(({ name }) => name);
  assert.deepEqual(
    names,
    roles.map((role) => `tied/${role}`),
  );
  const problems = [
    ...findLandingProblems(hit.landings),
    ...findPlaceProblems(hit, options.screen),
  ];
  assert.deepEqual(problems, [], `${roles.length} on the ${options.side} track`);
}

for (const [label, ...dolls] of ROLES) {
  test(`"${label}" land as their own dead dolls, 1 and 5 on both tracks`, async () => {
    const roles = dolls.length === 1 ? Array(5).fill(dolls[0]) : dolls;
    for (const side of ["top", "bottom"]) {
      await checkRoles({ side, label, roles: roles.slice(0, 1) });
      await checkRoles({ side, label, roles });
      await checkRoles({ side, label, roles, screen: PHONE });
    }
  });
}

// Each of them is only ever alone on a track.
for (const [label, role] of [
  ["Your ex", "influencer-1"],
  ["Your brother", "teacher"],
  ["His husband", "influencer-2"],
  ["1 dog hater", "influencer-3"],
]) {
  test(`"${label}" lands as their own dead doll, on both tracks`, async () => {
    for (const side of ["top", "bottom"]) {
      for (const screen of [undefined, PHONE]) {
        await checkRoles({ side, label, roles: [role], screen });
      }
    }
  });
}

test("a family of 3 is a mother, a child and a father", async () => {
  await checkRoles({ side: "top", label: "Family of 3", roles: ["selfie", "child", "dad"] });
});

// On the lower track "You" is the player with the lever: see the tests of the player below.
test('"You" on the main track land as their own dead dolls, 1 and 5', async () => {
  await checkRoles({ side: "top", label: "You", roles: ["you"] });
  await checkRoles({ side: "top", label: "You", roles: Array(5).fill("you") });
});

// What shows of the player in the current round: the whole player, the doll that flies off, and
// the lever without the player. And his shadow.
function getPlayerParts(page) {
  return page.evaluate(() => {
    const count = (selector) => window.scene.getShownBoxes(`.scene-round ${selector}`).length;
    return {
      players: count(".scene-player-frame"),
      dolls: count('.scene-doll-knock[data-name="you"]'),
      levers: count(".scene-lever-alone"),
      shadows: count(".scene-player > ellipse"),
    };
  });
}

test('"You": the player with the lever is the one the tram hits', async () => {
  for (const screen of SCREENS) {
    const page = await openPlayPage({ side: "bottom", label: "You", people: 1, screen });
    await blockVotes(page);
    const before = { players: 1, dolls: 0, levers: 0, shadows: 1 };
    assert.deepEqual(await getPlayerParts(page), before);
    await voteAndPause(page, "bottom");
    const hitMs = await page.evaluate(() => window.scene.getFlightTimes("bottom")[0].start);
    const getPartsAt = async (ms) => {
      await page.evaluate((ms) => window.scene.showTime(ms), ms);
      return getPlayerParts(page);
    };
    const gone = { players: 0, dolls: 0, levers: 1, shadows: 0 };
    assert.deepEqual(await getPartsAt(hitMs - 10), before);
    assert.deepEqual(await getPartsAt(hitMs + 10), { ...gone, dolls: 1 });
    const hit = await measureHit(page, "bottom");
    assert.deepEqual(await getPlayerParts(page), gone);
    await page.context().close();

    assert.deepEqual(
      hit.deadDolls.map(({ name }) => name),
      ["untied/you"],
    );
    const problems = [...findLandingProblems(hit.landings), ...findPlaceProblems(hit, screen)];
    assert.deepEqual(problems, []);
  }
});

// Where the lever lies or stands without the player, and where the track is that the tram drives over.
function getLeverPlace(page) {
  return page.evaluate(() => {
    const { scene } = window;
    const [lever] = scene.getShownBoxes(".scene-lever-alone image:not(.scene-grass)");
    return {
      x: (lever.left + lever.right) / 2,
      y: (lever.top + lever.bottom) / 2,
      tramFront: scene.getBox(scene.getShownTram()).right,
      trackBottom: scene.getTrackRows("bottom").bottom,
      window: scene.getWindowSize(),
    };
  });
}

test('"You": the tram throws the lever too, off the track and into the picture', async () => {
  for (const screen of SCREENS) {
    const page = await openPlayPage({ side: "bottom", label: "You", people: 1, screen });
    await blockVotes(page);
    await voteAndPause(page, "bottom");
    const hitMs = await page.evaluate(() => window.scene.getFlightTimes("bottom")[0].start);
    const showTime = (ms) => page.evaluate((ms) => window.scene.showTime(ms), ms);
    await showTime(hitMs + 10);
    const { x: standsX, y: standsY } = await getLeverPlace(page);
    // It leaves its spot before the front of the tram is past its middle. On the way the tram may pass behind it.
    for (let ms = hitMs + 10; ms < hitMs + 1000; ms += 20) {
      await showTime(ms);
      const { x, y, tramFront } = await getLeverPlace(page);
      const hasMoved = Math.hypot(x - standsX, y - standsY) > 2;
      assert.ok(hasMoved || tramFront < x, `${screen.width} px: the tram drives through it`);
    }
    await showTime(60_000);
    const { x, y, trackBottom, window } = await getLeverPlace(page);
    assert.ok(y > trackBottom, `${screen.width} px: it lies on the track`);
    assert.ok(x > 0 && x + 60 < window.width && y + 25 < window.height, `${screen.width} px`);
    await page.context().close();
  }
});

test('"You" lives when the tram stays on the main track', async () => {
  const you = { label: "You", people: 1 };
  const page = await openPlayPage({ side: "top", ...FIVE_PEOPLE, others: you });
  await blockVotes(page);
  await voteAndPause(page, "top");
  await page.evaluate(() => window.scene.showTime(60_000));
  assert.deepEqual(await getPlayerParts(page), { players: 1, dolls: 0, levers: 0, shadows: 1 });
  await page.context().close();
});
