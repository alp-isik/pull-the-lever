// When the people on a track speak while the player points (client/src/components/scene/sceneSounds.js),
// with fake time and no browser: what the player hears for a slow point, a quick touch and a fast
// sweep over both answers. The voices of the real game in Chrome: scripts/browser-tests/test-sounds.js.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getVoices } from "../src/components/scene/voices.js";

// Each voice that starts, as { mood, at }, at in ms of fake time.
let heard = [];

vi.mock("../src/sounds.js", () => ({
  playSound: (name) => {
    heard.push({ mood: name.split("-")[1], at: performance.now() });
    return () => {};
  },
  playLoop: () => () => {},
  hushMusic: () => {},
  returnMusic: () => {},
}));
// Only the drive needs these, and they need a browser.
vi.mock("../src/components/scene/drive.js", () => ({}));
vi.mock("../src/components/scene/timing.js", () => ({}));

const MOM = getVoices(["mother"]);
const DAD = getVoices(["dad"]);

let people;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  // A fresh page: the module knows no frights from before.
  vi.resetModules();
  people = await import("../src/components/scene/sceneSounds.js");
  heard = [];
});

afterEach(() => {
  vi.useRealTimers();
});

function pointAt(side, ms) {
  people.scarePeople(side, side === "top" ? MOM : DAD);
  vi.advanceTimersByTime(ms);
}

// Returns the side whose faces breathe out, as relievePeople does.
function pointAway(ms) {
  const relievedSide = people.relievePeople();
  vi.advanceTimersByTime(ms);
  return relievedSide;
}

function getMoods() {
  return heard.map(({ mood }) => mood);
}

// The mouse goes from one answer to the other and back, staying onMs on each, with gapMs between them.
function sweep(times, onMs, gapMs) {
  for (let pass = 0; pass < times; pass++) {
    for (const side of ["top", "bottom"]) {
      pointAt(side, onMs);
      pointAway(gapMs);
    }
  }
}

function getFearTimes() {
  return heard.filter(({ mood }) => mood === "scared").map(({ at }) => at);
}

test("a slow point and away: one fright, then one phew, with the relieved faces", () => {
  pointAt("top", 800);
  expect(pointAway(1000)).toBe("top");
  expect(getMoods()).toEqual(["scared", "relieved"]);
});

test("a quick touch: a fright, but no phew, and the faces do not breathe out", () => {
  pointAt("top", 200);
  expect(pointAway(1500)).toBe(null);
  expect(getMoods()).toEqual(["scared"]);
});

test.each([
  [200, 100],
  [250, 50],
  [300, 100],
])(
  "a sweep over both answers (%i ms on each): a fright for each answer, and no phew",
  (onMs, gapMs) => {
    sweep(10, onMs, gapMs);
    vi.advanceTimersByTime(2000);
    expect(getMoods()).toEqual(Array(20).fill("scared"));
  },
);

test("a very fast sweep (40 ms on each): a fright every 200 ms, never closer, and no phew", () => {
  sweep(10, 40, 20);
  vi.advanceTimersByTime(2000);
  const fearTimes = getFearTimes();
  // 10 times over both answers take 1.2 seconds.
  expect(fearTimes.length).toBeGreaterThanOrEqual(5);
  fearTimes.slice(1).forEach((at, index) => {
    const gap = at - fearTimes[index];
    expect(gap).toBeGreaterThanOrEqual(200);
    expect(gap).toBeLessThan(260);
  });
  expect(getMoods()).not.toContain("relieved");
});

test("after 3 frights in 3 seconds the frights go on, but the phew and the relieved faces stop", () => {
  sweep(2, 600, 200);
  expect(getMoods()).toEqual(["scared", "relieved", "scared", "relieved", "scared", "scared"]);
  // Also when the mouse slows down, as long as it does not rest.
  pointAt("bottom", 900);
  expect(pointAway(900)).toBe(null);
  expect(getMoods().slice(6)).toEqual(["scared"]);
});

test("after a rest of a second away, a slow point and away gives a phew again", () => {
  sweep(5, 100, 50);
  vi.advanceTimersByTime(1000);
  heard = [];
  pointAt("top", 800);
  expect(pointAway(1000)).toBe("top");
  expect(getMoods()).toEqual(["scared", "relieved"]);
});

test("after a rest of a second on an answer, the leave gives a phew again", () => {
  sweep(2, 600, 200);
  heard = [];
  pointAt("top", 1100);
  expect(pointAway(1000)).toBe("top");
  expect(getMoods()).toEqual(["scared", "relieved"]);
});

test("back on the same answer before the phew: no new sound", () => {
  pointAt("top", 800);
  pointAway(20);
  pointAt("top", 800);
  expect(getMoods()).toEqual(["scared"]);
});

test("two frights are at least 200 ms apart", () => {
  pointAt("top", 50);
  pointAt("bottom", 500);
  const [first, second] = heard.map(({ at }) => at);
  expect(second - first).toBe(200);
});
