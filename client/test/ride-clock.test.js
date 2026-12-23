// When the clock of the ride plays a sound (client/src/components/scene/ride/clock.js), with animations of our own: the
// test ends them, as the browser does in the first frame after their end.
import { beforeEach, expect, test, vi } from "vitest";
import { makeClock } from "../src/components/scene/ride/clock.js";

// The real ones need a browser, and the test has sounds of its own.
vi.mock("../src/components/scene/ride/rideSounds.js", () => ({ stopRideSounds: () => {} }));

let animations;

// Gives the page a time, and ends every animation that is over by then.
async function showFrame(now) {
  document.timeline.currentTime = now;
  for (const { startTime, playbackRate, duration, finish } of animations) {
    if (startTime + duration / playbackRate <= now) {
      finish();
    }
  }
  // The callbacks of the promises run.
  await new Promise((resolve) => setTimeout(resolve));
}

const root = {
  animate(keyframes, { duration }) {
    const { promise: finished, resolve: finish } = Promise.withResolvers();
    const animation = {
      ...{ duration, finished, finish, startTime: 0, playbackRate: 1 },
      // As in a browser: it goes on from where it is.
      updatePlaybackRate(rate) {
        const now = document.timeline.currentTime;
        const place = (now - animation.startTime) * animation.playbackRate;
        Object.assign(animation, { startTime: now - place / rate, playbackRate: rate });
      },
    };
    animations.push(animation);
    return animation;
  },
};

let played;
const sound = (name, at, more) => ({ at, play: () => played.push(name), ...more });

beforeEach(() => {
  animations = [];
  played = [];
  vi.stubGlobal("document", { timeline: { currentTime: 0 } });
});

test("each sound plays at its moment, also when a frame comes a bit late", async () => {
  makeClock(root).playSounds([sound("bell", 0), sound("step", 300), sound("door", 600)]);
  await showFrame(0);
  expect(played).toEqual(["bell"]);
  await showFrame(350);
  await showFrame(620);
  expect(played).toEqual(["bell", "step", "door"]);
});

test("what a tab in the background missed does not come later, and the rest does", async () => {
  makeClock(root).playSounds([sound("step", 300), sound("door", 600), sound("skid", 9100)]);
  await showFrame(9000);
  expect(played).toEqual([]);
  await showFrame(9105);
  expect(played).toEqual(["skid"]);
});

test("a sound that goes on still starts and ends when that comes late", async () => {
  const railsStart = sound("rails", 300, { goesOn: true });
  const railsEnd = sound("end of the rails", 600, { goesOn: true });
  makeClock(root).playSounds([railsStart, railsEnd]);
  await showFrame(450);
  expect(played).toEqual(["rails"]);
  await showFrame(9000);
  expect(played).toEqual(["rails", "end of the rails"]);
});

test("at double speed a sound is not late", async () => {
  const clock = makeClock(root);
  clock.playSounds([sound("step", 1000)]);
  await showFrame(200);
  clock.hurry();
  await showFrame(610);
  expect(played).toEqual(["step"]);
});
