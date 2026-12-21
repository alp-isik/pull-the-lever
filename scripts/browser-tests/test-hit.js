// Check the hit of the built game in Chrome: the tram touches each doll when it flies off, the
// flight ends exactly on its own dead doll, and all of it stays inside the scene. The same for a car
// and a bag of money, for the player on the track, and for the tram that derails, after which
// a tram of another city comes. After the drive, the scene's edge never cuts through the player. No
// flower in the grass is ever under a part of the scene, in any kind of round. It pauses the drive
// and moves it by hand, so it measures the same frames each time. It uses a database in memory.
// How it measures in the page: hit-measures.js. All sizes are scene units: one unit is 1/724 of the
// stage's height.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  OTHER_SIDE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  voteLimit,
  waitForPictures,
} from "../start-game.js";
import { addMeasures } from "./hit-measures.js";

const LAPTOP = { width: 1280, height: 800 };
const SCREENS = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
  LAPTOP,
  { width: 1920, height: 1080 },
];

// Every player has this tram from the start (trams.js).
const TRAM = "oslo";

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
  ["Family of 5", "mother", "child", "dad", "child", "child"],
];
const THINGS = [
  ["Your ex's car", "car"],
  ["Bag of money", "bag"],
];

// The dead doll is another picture than the living one, so its body fits to a few units.
const MAX_JUMP = 4;
const MAX_TURN = 3;
const MAX_TOUCH_GAP = 6;
// A dead plain doll is about 140 units long. Closer than this, two of them lie on a pile.
const MIN_DISTANCE = 140;
// The scene fades out over 3% of its height and 4% of its width. A doll may reach into the outer
// end of the fade by half of it.
const EDGE = { x: 0.02, y: 0.015 };
const FRAME_MS = 25;

let browser;
let origin;
let firstDilemma;
let secondDilemma;

before(async () => {
  ({ browser, origin } = await startGame());
  const track = toTrack(FIVE_PEOPLE);
  firstDilemma = await createDilemma("First?", track, track);
  secondDilemma = await createDilemma("Second?", track, track);
});

after(stopGame);

// A new player on the first dilemma, with these dolls on the picked track, and others ({ label,
// people }) on the other track.
async function openPlayPage({
  side,
  label,
  people,
  others = FIVE_PEOPLE,
  screen = LAPTOP,
  reducedMotion,
}) {
  const tracks = { [side]: { label, people }, [OTHER_SIDE[side]]: others };
  await updateDilemma(firstDilemma.id, "First?", toTrack(tracks.top), toTrack(tracks.bottom));
  const context = await browser.newContext({
    viewport: screen,
    reducedMotion,
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: "tram", value: TRAM }] }],
    },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(`${origin}/play`);
  await page.getByRole("button", { name: ANSWERS[side] }).waitFor();
  await waitForPictures(page);
  await page.evaluate(addMeasures);
  return page;
}

async function voteAndPause(page, side) {
  await page.getByRole("button", { name: ANSWERS[side] }).click();
  await page.waitForFunction(() =>
    document.getAnimations().some((a) => a.effect.target.matches(".scene-tram-move")),
  );
  await page.evaluate(() => window.scene.pause());
}

// What the test needs of every flight: the first and the last frame, every frame between them,
// and the end of the drive.
function measureHit(page, side) {
  return page.evaluate(
    ([side, frameMs]) => {
      const { scene } = window;
      const times = scene.getFlightTimes(side);
      const landings = times.map(({ start, end }, index) => {
        scene.showTime(start);
        const touchGap = scene.getTouchGap(side, index, start);
        scene.showTime(end);
        return {
          touchGap,
          flying: scene.getDolls(side)[index],
          dead: scene.getDeadDolls(side)[index],
        };
      });
      const flights = [];
      for (let ms = times[0].start; ms <= times.at(-1).end; ms += frameMs) {
        scene.showTime(ms);
        const dolls = scene.getDolls(side);
        flights.push(...dolls.filter((_, index) => ms >= times[index].start).map(({ box }) => box));
      }
      scene.showTime(60_000);
      const others = [
        ...scene.getDolls(side === "top" ? "bottom" : "top").map(({ box }) => box),
        scene.getBox(document.querySelector(".scene-round .scene-player-frame")),
        scene.getBox(scene.getShownTram()),
      ];
      return {
        landings,
        flights,
        windowSize: scene.getWindowSize(),
        trackRows: scene.getTrackRows(side),
        deadDolls: scene.getDeadDolls(side),
        others,
      };
    },
    [side, FRAME_MS],
  );
}

function getAngleBetween(a, b) {
  const difference = Math.abs(a - b) % 360;
  return Math.min(difference, 360 - difference);
}

function isInside(box, { width, height }) {
  return (
    box.left >= width * EDGE.x &&
    box.right <= width * (1 - EDGE.x) &&
    box.top >= height * EDGE.y &&
    box.bottom <= height * (1 - EDGE.y)
  );
}

function areApart(a, b) {
  return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
}

// What is wrong with the first and last frame of each flight, in words.
function findLandingProblems(landings) {
  return landings.flatMap(({ touchGap, flying, dead }, index) => {
    const name = `doll ${index + 1}`;
    const jump = Math.hypot(flying.x - dead.x, flying.y - dead.y);
    const turn = getAngleBetween(flying.degrees, dead.degrees);
    const problems = [];
    if (dead.name !== flying.name) {
      problems.push(`${name} is a ${flying.name} and lands as a ${dead.name}`);
    }
    if (Math.abs(dead.length - flying.length) > MAX_JUMP) {
      problems.push(`${name} is ${flying.length} units long and ${dead.length} when it is dead`);
    }
    if (Math.abs(touchGap) > MAX_TOUCH_GAP) {
      problems.push(`${name} flies off when the tram is ${touchGap.toFixed(0)} units away`);
    }
    if (jump > MAX_JUMP) {
      problems.push(`${name} jumps ${jump.toFixed(0)} units at the end`);
    }
    if (turn > MAX_TURN) {
      problems.push(`${name} turns ${turn.toFixed(0)} degrees at the end`);
    }
    return problems;
  });
}

// What is wrong with where the dolls fly and lie, in words.
function findPlaceProblems({ flights, deadDolls, windowSize, trackRows, others }) {
  const problems = [];
  const outside = flights.filter((box) => !isInside(box, windowSize));
  if (outside.length > 0) {
    problems.push(`a doll flies out of the scene in ${outside.length} of ${flights.length} places`);
  }
  deadDolls.forEach(({ x, y, box }, index) => {
    const name = `dead doll ${index + 1}`;
    if (!isInside(box, windowSize)) {
      problems.push(`${name} lies outside the scene`);
    }
    if (y >= trackRows.top && y <= trackRows.bottom) {
      problems.push(`${name} lies on the track`);
    }
    if (!others.every((other) => areApart(box, other))) {
      problems.push(`${name} lies on a living doll, the player or the tram`);
    }
    const next = deadDolls[index + 1];
    const distance = next ? Math.hypot(x - next.x, y - next.y) : Infinity;
    if (distance < MIN_DISTANCE) {
      problems.push(`${name} is ${distance.toFixed(0)} units from the next one`);
    }
  });
  return problems;
}

for (const screen of SCREENS) {
  for (const side of ["top", "bottom"]) {
    for (const people of [1, 5]) {
      test(`${people} hit on the ${side} track, ${screen.width} x ${screen.height}`, async () => {
        const label = people === 1 ? "1 person" : "5 people";
        const page = await openPlayPage({ side, label, people, screen });
        await voteAndPause(page, side);
        const hit = await measureHit(page, side);
        await page.context().close();

        assert.equal(hit.landings.length, people);
        assert.deepEqual([...findLandingProblems(hit.landings), ...findPlaceProblems(hit)], []);
      });
    }
  }
}

// The votes of all the tests would go over the limit of 60 a minute. The drive does not wait for the
// server, so in a test that ends with the drive, the vote stays without an answer.
async function blockVotes(page) {
  await page.route("**/votes", () => {});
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
  const problems = [...findLandingProblems(hit.landings), ...findPlaceProblems(hit)];
  assert.deepEqual(problems, [], `${roles.length} on the ${options.side} track`);
}

for (const [label, ...dolls] of ROLES) {
  test(`"${label}" land as their own dead dolls, 1 and 5 on both tracks`, async () => {
    const roles = dolls.length === 1 ? Array(5).fill(dolls[0]) : dolls;
    for (const side of ["top", "bottom"]) {
      await checkRoles({ side, label, roles: roles.slice(0, 1) });
      await checkRoles({ side, label, roles });
    }
  });
}

test("a family of 3 is a mother, a child and a father", async () => {
  await checkRoles({ side: "top", label: "Family of 3", roles: ["mother", "child", "dad"] });
});

// On the lower track "You" is the player at the lever: see the tests of the player below.
test('"You" on the main track land as their own dead dolls, 1 and 5', async () => {
  await checkRoles({ side: "top", label: "You", roles: ["you"] });
  await checkRoles({ side: "top", label: "You", roles: Array(5).fill("you") });
});

// The whole crash of a car or a bag: the frame when the tram touches it, all the places its parts
// fly through, and the end of the drive.
function measureThingHit(page, side) {
  return page.evaluate(
    ([side, frameMs]) => {
      const { scene } = window;
      const item = `.scene-round .scene-item[data-side="${side}"]`;
      const parts = [".scene-thing-whole", ".scene-thing-broken", ".scene-note"];
      const partsSelector = parts.map((part) => `${item} ${part}`).join(", ");
      const moving = [
        ...document.querySelectorAll(`${item} .scene-thing-move, ${item} .scene-note`),
      ];
      const times = moving.map(scene.getMoveTimes);
      const start = Math.min(...times.map((time) => time.start));
      const end = Math.max(...times.map((time) => time.end));
      scene.showTime(start);
      const touchGap = scene.getTouchGap(side, 0, start);
      const places = [];
      for (let ms = start; ms <= end; ms += frameMs) {
        scene.showTime(ms);
        places.push(...scene.getShownBoxes(partsSelector));
      }
      scene.showTime(60_000);
      const others = [
        ...scene.getDolls(side === "top" ? "bottom" : "top").map(({ box }) => box),
        ...scene.getShownBoxes(".scene-round .scene-player-frame"),
        scene.getBox(scene.getShownTram()),
      ];
      return {
        touchGap,
        places,
        wholeCount: scene.getShownBoxes(`${item} .scene-thing-whole`).length,
        broken: scene.getShownBoxes(`${item} .scene-thing-broken`),
        notes: scene.getShownBoxes(`${item} .scene-note`),
        others,
        windowSize: scene.getWindowSize(),
        trackRows: scene.getTrackRows(side),
      };
    },
    [side, FRAME_MS],
  );
}

for (const [label, thing] of THINGS) {
  for (const side of ["top", "bottom"]) {
    test(`the ${thing} on the ${side} track breaks at the touch and lies on the grass`, async () => {
      for (const screen of SCREENS) {
        const page = await openPlayPage({ side, label, people: 1, screen });
        await blockVotes(page);
        await voteAndPause(page, side);
        const hit = await measureThingHit(page, side);
        await page.context().close();

        const size = `${screen.width} x ${screen.height}`;
        assert.ok(Math.abs(hit.touchGap) <= MAX_TOUCH_GAP, `${size}: gap ${hit.touchGap}`);
        const outside = hit.places.filter((box) => !isInside(box, hit.windowSize));
        assert.deepEqual(outside, [], `${size}: outside the scene`);
        assert.equal(hit.wholeCount, 0);
        assert.equal(hit.broken.length, 1);
        assert.equal(hit.notes.length, thing === "bag" ? 6 : 0);
        for (const box of [...hit.broken, ...hit.notes]) {
          // Behind the main track, or in front of the lower one.
          const { top, bottom } = hit.trackRows;
          const isBeside = side === "top" ? (box.top + box.bottom) / 2 < top : box.bottom > bottom;
          assert.ok(isBeside, `${size}: it lies on the track`);
          const isFree = hit.others.every((other) => areApart(box, other));
          assert.ok(isFree, `${size}: it lies on a doll, the player or the tram`);
        }
      }
    });
  }
}

test("a thing on a track is alone, also when the dilemma says 5", async () => {
  const page = await openPlayPage({ side: "bottom", label: "Bag of money", people: 5 });
  assert.equal(await page.locator('.scene-round .scene-item[data-side="bottom"]').count(), 1);
  await page.context().close();
});

// What shows of the player in the current round: the whole player, the doll that flies off, and
// the lever without the player.
function getPlayerParts(page) {
  return page.evaluate(() => {
    const count = (selector) => window.scene.getShownBoxes(`.scene-round ${selector}`).length;
    return {
      players: count(".scene-player-frame"),
      dolls: count('.scene-doll-knock[data-name="you"]'),
      levers: count(".scene-lever-alone"),
    };
  });
}

test('"You": the player at the lever is the one the tram hits', async () => {
  for (const screen of SCREENS) {
    const page = await openPlayPage({ side: "bottom", label: "You", people: 1, screen });
    await blockVotes(page);
    assert.deepEqual(await getPlayerParts(page), { players: 1, dolls: 0, levers: 0 });
    await voteAndPause(page, "bottom");
    const hitMs = await page.evaluate(() => window.scene.getFlightTimes("bottom")[0].start);
    const getPartsAt = async (ms) => {
      await page.evaluate((ms) => window.scene.showTime(ms), ms);
      return getPlayerParts(page);
    };
    assert.deepEqual(await getPartsAt(hitMs - 10), { players: 1, dolls: 0, levers: 0 });
    assert.deepEqual(await getPartsAt(hitMs + 10), { players: 0, dolls: 1, levers: 1 });
    const hit = await measureHit(page, "bottom");
    assert.deepEqual(await getPlayerParts(page), { players: 0, dolls: 0, levers: 1 });
    await page.context().close();

    assert.deepEqual(
      hit.deadDolls.map(({ name }) => name),
      ["untied/you"],
    );
    assert.deepEqual([...findLandingProblems(hit.landings), ...findPlaceProblems(hit)], []);
  }
});

test('"You" lives when the tram stays on the main track', async () => {
  const you = { label: "You", people: 1 };
  const page = await openPlayPage({ side: "top", ...FIVE_PEOPLE, others: you });
  await blockVotes(page);
  await voteAndPause(page, "top");
  await page.evaluate(() => window.scene.showTime(60_000));
  assert.deepEqual(await getPlayerParts(page), { players: 1, dolls: 0, levers: 0 });
  await page.context().close();
});

const PASSENGERS = { label: "2 passengers", people: 2 };

// If the window has room for the player, the tram and the buffer stop after the drive.
const REST_SCREENS = [
  { screen: { width: 1280, height: 800 }, hasRoom: true },
  { screen: { width: 1280, height: 860 }, hasRoom: true },
  { screen: { width: 1440, height: 900 }, hasRoom: true },
  { screen: { width: 1920, height: 1080 }, hasRoom: true },
  { screen: { width: 1280, height: 1024 }, hasRoom: false },
  { screen: { width: 1280, height: 880 }, hasRoom: true },
  { screen: { width: 1280, height: 910 }, hasRoom: true },
  { screen: { width: 1280, height: 920 }, hasRoom: false },
  { screen: { width: 844, height: 390 }, hasRoom: false },
  { screen: { width: 390, height: 844 }, hasRoom: false },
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
    assert.deepEqual([...findLandingProblems(landings), ...findPlaceProblems(places)], []);
    assert.ok(isInside(wreck, hit.windowSize), "the wreck lies outside the scene");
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

test("passengers who lived fade out when the tram drives on", async () => {
  const page = await openPlayPage({ side: "bottom", ...PASSENGERS });
  await page.getByRole("button", { name: ANSWERS.top }).click();
  await page.getByRole("button", { name: /Next dilemma/ }).click();
  const getOpacityAt = (ms) =>
    page.locator(".scene-passengers-before").evaluate((passengers, ms) => {
      const [fade] = passengers.getAnimations();
      fade.pause();
      fade.currentTime = ms;
      return Number(getComputedStyle(passengers).opacity);
    }, ms);
  assert.equal(await getOpacityAt(0), 1);
  assert.equal(await getOpacityAt(125), 0.5);
  assert.equal(await getOpacityAt(250), 0);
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

// The dead dolls' places, from the spot of the first doll on the other track, which stays where it is.
function getDeadSpots(page, side, round) {
  return page.evaluate(
    ([side, otherSide, round]) => {
      const { scene } = window;
      const start = scene.getFirstSpot(otherSide, round);
      return scene.getDeadDolls(side, round).map(({ x, y, degrees, opacity }) => ({
        spot: [x - start.x, y - start.y, degrees].map(Math.round),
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
    assert.deepEqual(await getDeadSpots(page, side, "scene-round-before"), atTheEnd);
    await page.context().close();

    const calmPage = await openPlayPage({ ...hit, reducedMotion: "reduce" });
    await calmPage.getByRole("button", { name: ANSWERS[side] }).click();
    await calmPage.getByRole("button", { name: /Next dilemma/ }).waitFor();
    assert.deepEqual(await getDeadSpots(calmPage, side, "scene-round"), atTheEnd);
    await calmPage.context().close();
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

// The browser's math moves a spot by up to about 0.0001 units, so a spot at exactly half a unit can
// round either way. Two spots are the same when they are this close.
const SPOT_NOISE = 0.01;

function assertSameSpots(actual, expected) {
  assert.equal(actual.length, expected.length);
  actual.forEach((spot, index) => {
    const distance = Math.hypot(spot[0] - expected[index][0], spot[1] - expected[index][1]);
    assert.ok(distance < SPOT_NOISE, `part ${index + 1} moved ${distance.toFixed(2)} units`);
  });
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
    const getTram = (page) => page.evaluate(() => window.scene.getBox(window.scene.getShownTram()));
    const getPlayers = (page) =>
      page.evaluate(() => window.scene.getShownBoxes(".scene-player-frame"));
    const waitingTram = await getTram(freshPage);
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
    const nextTram = await getTram(page);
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

// Starts a drive with a click, and returns the flowers that a part of the scene lies on in any frame
// of it. Then the drive stays as it ended, so the next one starts from there.
async function driveAndFindCoveredFlowers(page, button) {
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
    (frameMs) => window.scene.findCoveredFlowersInDrive(frameMs),
    FRAME_MS,
  );
  await page.evaluate(() => window.scene.endDrive());
  return covered;
}

// The last test, because it adds a third dilemma. Each tile has its own flowers (geometry.js:
// FLOWER_SPOTS), so the round is the same on 3 dilemmas, one for each tile.
test("no flower in the grass is ever under the tram, a doll, a thing or the player", async () => {
  const thirdDilemma = await createDilemma("Third?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
  for (const round of GRASS_ROUNDS) {
    const tracks = { [round.side]: round, [OTHER_SIDE[round.side]]: round.others ?? FIVE_PEOPLE };
    for (const { id, text } of [secondDilemma, thirdDilemma]) {
      await updateDilemma(id, text, toTrack(tracks.top), toTrack(tracks.bottom));
    }
    // 3 votes for each round, faster than a player.
    await voteLimit.resetKey("127.0.0.1");
    const page = await openPlayPage(round);
    const covered = await page.evaluate(() => window.scene.getCoveredFlowers());
    for (let tile = 0; tile < 3; tile++) {
      const answer = page.getByRole("button", { name: ANSWERS[round.side] });
      covered.push(...(await driveAndFindCoveredFlowers(page, answer)));
      if (tile < 2) {
        // The drive on to the next tile, also with the next tram after a derail.
        const next = page.getByRole("button", { name: /Next dilemma/ });
        covered.push(...(await driveAndFindCoveredFlowers(page, next)));
        await waitForPictures(page);
      }
    }
    await page.context().close();
    assert.deepEqual(covered, [], `${round.side}: ${round.label}`);
  }
});
