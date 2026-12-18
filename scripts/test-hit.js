// Check the hit of the built game in Chrome: the tram touches each doll when it flies off, the
// flight ends exactly on the dead doll, and all of it stays inside the scene. It pauses the drive
// and moves it by hand, so it measures the same frames each time. It uses a database in memory.
// All sizes are scene units: one unit is 1/724 of the stage's height.
import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

// The server reads its settings at import time.
process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
const { default: app } = await import("../server/src/app.js");
const { Option, sequelize } = await import("../server/src/models/index.js");
const { createDilemma } = await import("../server/src/services/dilemmas.js");

const LAPTOP = { width: 1280, height: 800 };
const SCREENS = [
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
  LAPTOP,
  { width: 1920, height: 1080 },
];
const ANSWERS = { top: /Leave it/, bottom: /Pull it/ };
const POSITIONS = { top: 0, bottom: 1 };
const OTHER_SIDE = { top: "bottom", bottom: "top" };

// The dead doll is another picture than the standing one, so its body fits to a few units.
const MAX_JUMP = 4;
const MAX_TURN = 3;
const MAX_TOUCH_GAP = 6;
// A lying plain doll is about 134 units long. Closer than this, two of them lie on a pile.
const MIN_DISTANCE = 125;
// The scene fades out over 3% of its height and 4% of its width. A doll may reach into the outer
// end of the fade by half of it.
const EDGE = { x: 0.02, y: 0.015 };
const FRAME_MS = 25;

let server;
let browser;
let origin;

before(async () => {
  await sequelize.sync();
  const track = { trackLabel: "5 people", peopleOnTrack: 5 };
  await createDilemma("First?", track, track);
  await createDilemma("Second?", track, track);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: "chrome" });
});

after(async () => {
  await browser?.close();
  server?.close();
  await sequelize.close();
});

// A new player on the first dilemma, with these dolls on the picked track.
async function openPlayPage({ side, label, people, screen = LAPTOP, reducedMotion }) {
  await Option.update(
    { trackLabel: label, peopleOnTrack: people },
    { where: { position: POSITIONS[side] } },
  );
  const context = await browser.newContext({ viewport: screen, reducedMotion });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(`${origin}/play`);
  await page.getByRole("button", { name: ANSWERS[side] }).waitFor();
  await page.evaluate(addMeasures);
  return page;
}

// Adds the measuring functions to the page. Runs in the page.
function addMeasures() {
  const stage = document.querySelector(".scene-stage");
  const unit = stage.getBoundingClientRect().height / 724;

  // A box on the screen in scene units, from the top left corner of the scene's window.
  function getBox(element) {
    const origin = document.querySelector(".scene-window").getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return {
      left: (box.left - origin.left) / unit,
      right: (box.right - origin.left) / unit,
      top: (box.top - origin.top) / unit,
      bottom: (box.bottom - origin.top) / unit,
    };
  }

  // Where a doll's body is: its middle, the angle from its feet to its head, and its box.
  // middle: the body's middle in the picture. up: the way to the head in the picture.
  function getBody(image, middle, up, length, width) {
    const origin = document.querySelector(".scene-window").getBoundingClientRect();
    const toScreen = image.getScreenCTM();
    const at = new DOMPoint(middle.x, middle.y).matrixTransform(toScreen);
    const head = new DOMPoint(middle.x + up.x, middle.y + up.y).matrixTransform(toScreen);
    const turn = Math.atan2(head.y - at.y, head.x - at.x);
    const x = (at.x - origin.left) / unit;
    const y = (at.y - origin.top) / unit;
    // A doll is about a round bar: a line through its middle, half its width thick.
    const reachX = Math.abs(Math.cos(turn)) * ((length - width) / 2) + width / 2;
    const reachY = Math.abs(Math.sin(turn)) * ((length - width) / 2) + width / 2;
    return {
      x,
      y,
      degrees: (turn * 180) / Math.PI,
      box: { left: x - reachX, right: x + reachX, top: y - reachY, bottom: y + reachY },
    };
  }

  // The first and last column with solid pixels of a picture, drawn as on the screen with 2 pixels
  // for each unit. The drawing shows 600 units across, and the rows of area, a box on the screen.
  function getPaintedColumns(image, area) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = Math.round((area.height / unit) * 2);
    const context = canvas.getContext("2d");
    const { x, y, width, height } = getSize(image);
    const toCanvas = new DOMMatrix()
      .translate(canvas.width / 2, 0)
      .scale(2 / unit)
      .translate(-area.left, -area.top)
      .multiply(image.getScreenCTM());
    context.setTransform(toCanvas);
    context.drawImage(image, x, y, width, height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let left = Infinity;
    let right = -Infinity;
    for (let index = 0; index < canvas.width * canvas.height; index++) {
      if (data[index * 4 + 3] > 128) {
        left = Math.min(left, (index % canvas.width) / 2);
        right = Math.max(right, (index % canvas.width) / 2);
      }
    }
    return { left, right };
  }

  // How far the tram's painted front is from a doll's painted edge, in the rows of the doll.
  function getTouchGap(side, index) {
    const doll = document.querySelector(
      `.scene-round .scene-doll-knock[data-side="${side}"][data-index="${index}"] image`,
    );
    const area = doll.getBoundingClientRect();
    return getPaintedColumns(doll, area).left - getPaintedColumns(getShownTram(), area).right;
  }

  function getSize(image) {
    const [x, y, width, height] = ["x", "y", "width", "height"].map((name) =>
      Number(image.getAttribute(name)),
    );
    return { x, y, width, height };
  }

  function findAll(selector) {
    const items = [...document.querySelectorAll(selector)];
    return items.sort((a, b) => a.dataset.index - b.dataset.index);
  }

  // Each standing or flying doll of a round on one track, left to right.
  function getDolls(side, round = "scene-round") {
    return findAll(`.${round} .scene-doll-knock[data-side="${side}"]`).map((doll) => {
      const image = doll.querySelector("image");
      const { x, y, width, height } = getSize(image);
      const middle = { x: x + width / 2, y: y + height / 2 };
      return {
        ...getBody(image, middle, { x: 0, y: -1 }, height, width),
        width,
        opacity: Number(getComputedStyle(doll).opacity),
      };
    });
  }

  // Each dead doll of a round on one track. In its picture the head is on the left, and the body
  // lies along the top edge, as thick as the standing doll is wide, with the blood below it.
  // thicknesses: the widths of the standing dolls.
  function getDeadDolls(side, thicknesses, round = "scene-round") {
    return findAll(`.${round} .scene-dead[data-side="${side}"]`).map((image, index) => {
      const { x, y, width } = getSize(image);
      const thickness = thicknesses[index];
      const middle = { x: x + width / 2, y: y + thickness / 2 };
      return {
        ...getBody(image, middle, { x: -1, y: 0 }, width, thickness),
        opacity: Number(getComputedStyle(image).opacity),
      };
    });
  }

  function getShownTram() {
    return [...document.querySelectorAll(".scene-tram-view")].reduce((shown, view) =>
      getComputedStyle(view).opacity >= getComputedStyle(shown).opacity ? view : shown,
    );
  }

  function getWindowSize() {
    const { right, bottom } = getBox(document.querySelector(".scene-window"));
    return { width: right, height: bottom };
  }

  // The rows of the straight part of a track: the highest rows are the main track, the next ones
  // the lower track, and after a pull the lower track of the next dilemma comes below them.
  function getTrackRows(side) {
    const boxes = [...document.querySelectorAll(".scene-near rect")].map(getBox);
    const main = Math.min(...boxes.map(({ top }) => top));
    const below = boxes.filter(({ top }) => top > main + 1).map(({ top }) => top);
    const top = side === "top" ? main : Math.min(...below);
    return boxes.find((box) => box.top === top);
  }

  window.scene = {
    getBox,
    getDolls,
    getDeadDolls,
    getShownTram,
    getTouchGap,
    getWindowSize,
    getTrackRows,
    // Stops the drive, so showTime can move it.
    pause() {
      window.scene.drive = document.getAnimations().filter((animation) => {
        const isFromCss = animation instanceof CSSAnimation || animation instanceof CSSTransition;
        return !isFromCss && stage.contains(animation.effect.target);
      });
      window.scene.drive.forEach((animation) => animation.pause());
    },
    showTime(ms) {
      window.scene.drive.forEach((animation) => {
        animation.currentTime = ms;
      });
    },
    // When each doll flies off and when its flight ends.
    getFlightTimes(side) {
      return findAll(`.scene-round .scene-doll-knock[data-side="${side}"]`).map((doll) => {
        const flight = window.scene.drive.find(
          (animation) =>
            animation.effect.target === doll &&
            animation.effect.getKeyframes().some((keyframe) => keyframe.transform),
        );
        const { delay, duration } = flight.effect.getTiming();
        return { start: delay, end: delay + duration };
      });
    },
  };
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
      const thicknesses = scene.getDolls(side).map(({ width }) => width);
      const landings = times.map(({ start, end }, index) => {
        scene.showTime(start);
        const touchGap = scene.getTouchGap(side, index);
        scene.showTime(end);
        return {
          touchGap,
          flying: scene.getDolls(side)[index],
          dead: scene.getDeadDolls(side, thicknesses)[index],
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
        deadDolls: scene.getDeadDolls(side, thicknesses),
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
      problems.push(`${name} lies on a standing doll, the player or the tram`);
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

test("a role doll lands on its own dead doll", async () => {
  const roles = [
    ["3 surgeons", 3],
    ["5 workers", 5],
    ["2 children", 2],
    ["5 aged 90", 5],
    ["5 murderers", 5],
  ];
  for (const side of ["top", "bottom"]) {
    for (const [label, people] of roles) {
      const page = await openPlayPage({ side, label, people });
      await voteAndPause(page, side);
      const { landings } = await measureHit(page, side);
      assert.deepEqual(findLandingProblems(landings), [], label);
      await page.context().close();
    }
  }
});

// The dead dolls' places, from the shadow of the first doll on the other track, which stays where
// it is.
function getDeadSpots(page, side, round) {
  return page.evaluate(
    ([side, otherSide, round]) => {
      const { scene } = window;
      const shadow = document.querySelector(
        `.${round} .scene-doll-shadow[data-side="${otherSide}"][data-index="0"]`,
      );
      const { left, top } = scene.getBox(shadow);
      const thicknesses = scene.getDolls(otherSide, round).map(({ width }) => width);
      return scene.getDeadDolls(side, thicknesses, round).map(({ x, y, degrees, opacity }) => ({
        spot: [x - left, y - top, degrees].map(Math.round),
        opacity,
      }));
    },
    [side, OTHER_SIDE[side], round],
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
    await page.waitForFunction(
      () => document.querySelector("button[aria-disabled]").ariaDisabled === "false",
    );
    assert.deepEqual(await getDeadSpots(page, side, "scene-round-before"), atTheEnd);
    await page.context().close();

    const calmPage = await openPlayPage({ ...hit, reducedMotion: "reduce" });
    await calmPage.getByRole("button", { name: ANSWERS[side] }).click();
    await calmPage.getByRole("button", { name: /Next dilemma/ }).waitFor();
    assert.deepEqual(await getDeadSpots(calmPage, side, "scene-round"), atTheEnd);
    await calmPage.context().close();
  });
}
