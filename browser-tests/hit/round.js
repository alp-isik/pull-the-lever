// One round of the game that a test plays and stops, and what it measures there: the tram touches each doll when it
// flies off, the flight ends on its own dead doll, and all of it stays in the scene. A test moves the drive by hand,
// so it measures the same frames each time. How it measures in the page: scene-measures.js. All sizes are scene
// units. An import of this file starts the game for the tests of that file, with a database in memory.
import { after, before } from "node:test";
import {
  ANSWERS,
  createDilemma,
  FIVE_PEOPLE,
  OTHER_SIDE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  waitForPictures,
} from "../../scripts/start-game.js";
import { addMeasures } from "../helpers/scene-measures.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "../helpers/screens.js";
import { waitForDrive } from "../helpers/steps.js";

export const SCREENS = [
  PHONE,
  SMALL_PHONE,
  PHONE_ON_ITS_SIDE,
  LAPTOP,
  { width: 1920, height: 1080 },
];

// A screen with the staging of a phone (stagings.js): the picture stands still, and the dead lie closer.
const isPhone = ({ width, height }) => width < 640 || height <= 480;

// Every player has this tram from the start (trams.js).
export const TRAM = "oslo";

// The dead doll is another picture than the living one, so its body fits to a few units.
const MAX_JUMP = 4;
const MAX_TURN = 3;
export const MAX_TOUCH_GAP = 6;
// A dead plain doll is about 140 units long. Closer than this, two of them lie on a pile.
const MIN_DISTANCE = 140;
// On a phone they lie in two rows, or close together in one: the bodies may touch, but none covers another one by
// more than this.
const MAX_COVER = 15;
// The scene fades out over 3% of its height and 4% of its width. A doll may reach into the outer
// end of the fade by half of it. On an upright phone the sides do not fade: the window ends at the screen.
const EDGE = { x: 0.02, y: 0.015 };
const isUprightPhone = ({ width }) => width < 640;
export const FRAME_MS = 25;
// The lever, with the player at it or alone when he is on the tram.
export const LEVER = ".scene-round .scene-player-frame, .scene-ride-lever image";

let browser;
let origin;
let firstDilemma;
export let secondDilemma;

before(async () => {
  ({ browser, origin } = await startGame());
  const track = toTrack(FIVE_PEOPLE);
  firstDilemma = await createDilemma("First?", track, track);
  secondDilemma = await createDilemma("Second?", track, track);
});

after(stopGame);

// A new player on the first dilemma, with these dolls on the picked track, and others ({ label,
// people }) on the other track.
export async function openPlayPage({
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
  await addMeasures(page);
  return page;
}

export async function voteAndPause(page, side) {
  await page.getByRole("button", { name: ANSWERS[side] }).click();
  await waitForDrive(page);
  await page.evaluate(() => window.scene.pause());
}

// What the test needs of every flight: the first and the last frame, every frame between them,
// and the end of the drive.
export function measureHit(page, side) {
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

export function isInside(box, { width, height }, screen) {
  const edgeX = screen !== undefined && isUprightPhone(screen) ? 0 : EDGE.x;
  return (
    box.left >= width * edgeX &&
    box.right <= width * (1 - edgeX) &&
    box.top >= height * EDGE.y &&
    box.bottom <= height * (1 - EDGE.y)
  );
}

export function areApart(a, b) {
  return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
}

// What is wrong with the first and last frame of each flight, in words.
export function findLandingProblems(landings) {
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

// How far one box covers another one, on its shorter side. Negative: they are apart.
function getCover(a, b) {
  const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return Math.min(across, down);
}

// What is wrong with where the dolls fly and lie, in words. screen: the size of the window, a wide one if there is
// none.
export function findPlaceProblems({ flights, deadDolls, windowSize, trackRows, others }, screen) {
  const isOnPhone = screen !== undefined && isPhone(screen);
  const problems = [];
  const outside = flights.filter((box) => !isInside(box, windowSize, screen));
  if (outside.length > 0) {
    problems.push(`a doll flies out of the scene in ${outside.length} of ${flights.length} places`);
  }
  deadDolls.forEach(({ x, y, box }, index) => {
    const name = `dead doll ${index + 1}`;
    if (!isInside(box, windowSize, screen)) {
      problems.push(`${name} lies outside the scene`);
    }
    if (y >= trackRows.top && y <= trackRows.bottom) {
      problems.push(`${name} lies on the track`);
    }
    if (!others.every((other) => areApart(box, other))) {
      problems.push(`${name} lies on a living doll, the player or the tram`);
    }
    if (isOnPhone) {
      const covers = deadDolls.slice(index + 1).map((other) => getCover(box, other.box));
      if (covers.some((cover) => cover > MAX_COVER)) {
        problems.push(`${name} lies ${Math.max(...covers).toFixed(0)} units on another one`);
      }
      return;
    }
    const next = deadDolls[index + 1];
    const distance = next ? Math.hypot(x - next.x, y - next.y) : Infinity;
    if (distance < MIN_DISTANCE) {
      problems.push(`${name} is ${distance.toFixed(0)} units from the next one`);
    }
  });
  return problems;
}

// The votes of all the tests would go over the limit of 60 a minute. The drive does not wait for the
// server, so in a test that ends with the drive, the vote stays without an answer.
export async function blockVotes(page) {
  await page.route("**/votes", () => {});
}
