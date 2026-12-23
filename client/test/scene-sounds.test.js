// When the people on a track speak while the player points (client/src/components/scene/sound/sceneSounds.js),
// with fake time and no browser: what the player hears for a slow point, a quick touch, a fast sweep over
// both answers and the stop after it, and when the faces breathe out. The voices of the real game in
// Chrome: browser-tests/sounds/.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getVoices } from "../src/components/scene/sound/voices.js";

// The "phew" comes this long after the mouse leaves the answers and touches none of them.
const SETTLE_MS = 300;
// The shortest time from the start of a fright to the "phew" of the same people: the fright is over.
const HEARD_FEAR_MS = 500;

// Each voice that starts, as { mood, at }, at in ms of fake time.
let heard = [];
// Each time the faces of a side breathe out, or are calm again with no "phew", as { side, at }.
let relieved = [];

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
vi.mock("../src/components/scene/motion/drive.js", () => ({}));
vi.mock("../src/components/scene/motion/timing.js", () => ({}));

const MOM = getVoices(["mother"]);
const DAD = getVoices(["dad"]);

let people;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  // A fast computer: the next frame comes at once.
  vi.stubGlobal("requestAnimationFrame", (draw) => draw());
  vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  // A fresh page: the module knows no frights from before.
  vi.resetModules();
  people = await import("../src/components/scene/sound/sceneSounds.js");
  heard = [];
  relieved = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function pointAt(side, ms, voices = side === "top" ? MOM : DAD) {
  people.scarePeople(side, voices);
  vi.advanceTimersByTime(ms);
}

function pointAway(ms) {
  people.relievePeople((side) => relieved.push({ side, at: performance.now() }));
  vi.advanceTimersByTime(ms);
}

function getMoods() {
  return heard.map(({ mood }) => mood);
}

function findVoices(mood) {
  return heard.filter((voice) => voice.mood === mood);
}

// The mouse goes from one answer to the other and back, staying onMs on each, with gapMs between them.
// Returns when it left the last answer.
function sweep(times, onMs, gapMs) {
  let leftAt;
  for (let pass = 0; pass < times; pass++) {
    for (const side of ["top", "bottom"]) {
      pointAt(side, onMs);
      leftAt = performance.now();
      pointAway(gapMs);
    }
  }
  return leftAt;
}

test("a slow point and away: one fright, then one phew 300 ms after the leave, with the relieved faces", () => {
  pointAt("top", 800);
  const leftAt = performance.now();
  pointAway(1000);
  expect(getMoods()).toEqual(["scared", "relieved"]);
  const [phew] = findVoices("relieved");
  expect(phew.at - leftAt).toBe(SETTLE_MS);
  // The faces breathe out with the sound, not at the leave.
  expect(relieved).toEqual([{ side: "top", at: phew.at }]);
});

test("a quick touch: the phew waits until the fright is over, 500 ms after its start", () => {
  pointAt("top", 100);
  pointAway(1000);
  expect(getMoods()).toEqual(["scared", "relieved"]);
  const [fright, phew] = heard;
  expect(phew.at - fright.at).toBe(HEARD_FEAR_MS);
  expect(relieved).toEqual([{ side: "top", at: phew.at }]);
});

test.each([
  [40, 20],
  [200, 100],
  [250, 50],
  [300, 100],
  [600, 200],
  [900, 250],
])(
  "a sweep over both answers (%i ms on each, %i ms between): frights and no phew, then one phew soon after the stop",
  (onMs, gapMs) => {
    const leftAt = sweep(10, onMs, gapMs);
    expect(getMoods().length).toBeGreaterThan(4);
    expect(getMoods()).not.toContain("relieved");
    expect(relieved).toEqual([]);
    vi.advanceTimersByTime(2000);
    expect(findVoices("relieved").length).toBe(1);
    expect(getMoods().at(-1)).toBe("relieved");
    const [phew] = findVoices("relieved");
    // The settle time, or later when the last fright is too young.
    expect(phew.at - leftAt).toBeGreaterThanOrEqual(SETTLE_MS);
    expect(phew.at - leftAt).toBeLessThanOrEqual(HEARD_FEAR_MS);
    expect(relieved).toEqual([{ side: expect.any(String), at: phew.at }]);
  },
);

test("a very fast sweep (40 ms on each): a fright every 200 ms, never closer", () => {
  sweep(10, 40, 20);
  const fearTimes = findVoices("scared").map(({ at }) => at);
  // 10 times over both answers take 1.2 seconds.
  expect(fearTimes.length).toBeGreaterThanOrEqual(5);
  fearTimes.slice(1).forEach((at, index) => {
    const gap = at - fearTimes[index];
    expect(gap).toBeGreaterThanOrEqual(200);
    expect(gap).toBeLessThan(260);
  });
});

test.each([20, 100, 200, 299, 300, 400, 600, 1000])(
  "the phew starts at least 500 ms after the fright of the same people (%i ms between the answers)",
  (gapMs) => {
    for (const onMs of [30, 100, 250, 450, 700]) {
      sweep(3, onMs, gapMs);
    }
    vi.advanceTimersByTime(2000);
    heard.forEach((voice, index) => {
      if (voice.mood === "relieved") {
        expect(voice.at - heard[index - 1].at).toBeGreaterThanOrEqual(HEARD_FEAR_MS);
      }
    });
  },
);

test("a leave that is too short for the settle time gives no phew", () => {
  pointAt("top", 800);
  pointAway(SETTLE_MS - 1);
  pointAt("bottom", 800);
  expect(getMoods()).toEqual(["scared", "scared"]);
  expect(relieved).toEqual([]);
});

test("back on the same answer before the phew: no new sound", () => {
  pointAt("top", 800);
  pointAway(100);
  pointAt("top", 800);
  expect(getMoods()).toEqual(["scared"]);
  pointAway(1000);
  expect(getMoods()).toEqual(["scared", "relieved"]);
});

test("away before the fright of an answer: the phew goes to the people heard in fear last", () => {
  pointAt("top", 50);
  // The fright here waits for its turn, 200 ms after the one before, and the mouse leaves before it.
  pointAt("bottom", 50);
  pointAway(1000);
  expect(getMoods()).toEqual(["scared", "relieved"]);
  expect(relieved.map(({ side }) => side)).toEqual(["top"]);
});

test("a thing has no voice, but the mouse on it is still on the answers: no phew until it leaves", () => {
  pointAt("top", 800);
  pointAway(50);
  pointAt("bottom", 1000, []);
  expect(getMoods()).toEqual(["scared"]);
  pointAway(1000);
  expect(getMoods()).toEqual(["scared", "relieved"]);
  expect(relieved.map(({ side }) => side)).toEqual(["top"]);
});

test("nobody heard in fear: no phew, and after the settle time the faces are calm again", () => {
  pointAt("bottom", 500, []);
  const leftAt = performance.now();
  pointAway(1000);
  expect(heard).toEqual([]);
  expect(relieved).toEqual([{ side: null, at: leftAt + SETTLE_MS }]);
});

test("two frights are at least 200 ms apart", () => {
  pointAt("top", 50);
  pointAt("bottom", 500);
  const [first, second] = heard.map(({ at }) => at);
  expect(second - first).toBe(200);
});

test("a slow computer, where the next frame takes up to 50 ms: the frights are still at least 200 ms apart", () => {
  const frameWaits = [50, 1, 30, 10];
  let frames = 0;
  vi.stubGlobal("requestAnimationFrame", (draw) => setTimeout(draw, frameWaits[frames++ % 4]));
  sweep(20, 40, 20);
  const fearTimes = findVoices("scared").map(({ at }) => at);
  expect(fearTimes.length).toBeGreaterThanOrEqual(5);
  fearTimes.slice(1).forEach((at, index) => {
    expect(at - fearTimes[index]).toBeGreaterThanOrEqual(200);
  });
});
