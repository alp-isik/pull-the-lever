// When the people on a track speak while the player points (client/src/components/scene/sound/peopleSounds.js),
// with fake time and no browser: what the player hears for a slow point, a quick touch, a fast sweep over
// both answers and the moment after it. The voices of the real game in Chrome: browser-tests/sounds/.
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getVoices } from "../src/components/scene/sound/voices.js";

// Each voice that starts, as { name, at }, at in ms of fake time.
let heard = [];

vi.mock("../src/sounds.js", () => ({
  playSound: (name) => {
    heard.push({ name, at: performance.now() });
    return () => {};
  },
}));

const MOM = getVoices(["mother"]);
const DAD = getVoices(["dad"]);

let scarePeople;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  // A fast computer: the next frame comes at once.
  vi.stubGlobal("requestAnimationFrame", (draw) => draw());
  vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  // A fresh page: the module knows no frights from before.
  vi.resetModules();
  ({ scarePeople } = await import("../src/components/scene/sound/peopleSounds.js"));
  heard = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// The mouse is on the answer of these people for this long.
function pointAt(voices, ms) {
  const pointAway = scarePeople(voices);
  vi.advanceTimersByTime(ms);
  pointAway();
}

// The mouse goes from one answer to the other and back, staying onMs on each, with gapMs between them.
function sweep(times, onMs, gapMs) {
  for (let pass = 0; pass < times; pass++) {
    for (const voices of [MOM, DAD]) {
      pointAt(voices, onMs);
      vi.advanceTimersByTime(gapMs);
    }
  }
}

function getNames() {
  return heard.map(({ name }) => name);
}

function getGaps() {
  return heard.slice(1).map(({ at }, index) => at - heard[index].at);
}

test.each([800, 100])("a point for %i ms: one fright at once, and nothing after it", (ms) => {
  const pointedAt = performance.now();
  pointAt(MOM, ms);
  vi.advanceTimersByTime(3000);
  expect(heard).toEqual([{ name: "woman-scared", at: pointedAt }]);
});

test.each([
  [200, 100],
  [250, 50],
  [600, 200],
  [900, 1000],
])(
  "both answers, 10 times (%i ms on each, %i ms between): one fright for each touch",
  (onMs, gapMs) => {
    sweep(10, onMs, gapMs);
    vi.advanceTimersByTime(3000);
    expect(getNames()).toEqual(Array(10).fill(["woman-scared", "deep-scared"]).flat());
    expect(getGaps()).toEqual(Array(19).fill(onMs + gapMs));
  },
);

test("a very fast sweep (40 ms on each): a fright every 200 ms, never closer", () => {
  sweep(10, 40, 20);
  // 10 times over both answers take 1.2 seconds.
  expect(heard.length).toBeGreaterThanOrEqual(5);
  for (const gap of getGaps()) {
    expect(gap).toBeGreaterThanOrEqual(200);
    expect(gap).toBeLessThan(260);
  }
});

test("the second of two quick touches: its fright waits until 200 ms after the first one", () => {
  pointAt(MOM, 50);
  pointAt(DAD, 500);
  expect(getNames()).toEqual(["woman-scared", "deep-scared"]);
  expect(getGaps()).toEqual([200]);
});

test("away before the fright of an answer had its turn: it does not come", () => {
  pointAt(MOM, 50);
  pointAt(DAD, 50);
  vi.advanceTimersByTime(1000);
  expect(getNames()).toEqual(["woman-scared"]);
});

test("a thing has no voice", () => {
  pointAt([], 1000);
  expect(heard).toEqual([]);
});

test("a slow computer, where the next frame takes up to 50 ms: the frights are still at least 200 ms apart", () => {
  const frameWaits = [50, 1, 30, 10];
  let frames = 0;
  vi.stubGlobal("requestAnimationFrame", (draw) => setTimeout(draw, frameWaits[frames++ % 4]));
  sweep(20, 40, 20);
  expect(heard.length).toBeGreaterThanOrEqual(5);
  for (const gap of getGaps()) {
    expect(gap).toBeGreaterThanOrEqual(200);
  }
});
