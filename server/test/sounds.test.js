// The sounds of the game (client/src/sounds.js), without a browser: which voice the people on a track
// have, the versions of a sound, and the saved volume. What plays when in the
// browser: scripts/test-sounds.js.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getCast, getVoice } from "../../client/src/components/scene/cast.js";

// A browser's storage with these values in it.
function stubStorage(values = {}) {
  const items = new Map(Object.entries(values));
  vi.stubGlobal("localStorage", {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  });
}

// The module as a page has it after a load: it knows nothing of the page before.
async function loadPage() {
  vi.resetModules();
  return import("../../client/src/sounds.js");
}

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", { readyState: "complete" });
  stubStorage();
});

test.each([
  ["5 people", 5, "group"],
  ["2 passengers", 2, "group"],
  ["Family of 3", 3, "group"],
  ["1 person", 1, "man"],
  ["You", 1, "man"],
  ["1 teenager", 1, "man"],
  ["Your mom", 1, "woman"],
  ["Your grandma", 1, "woman"],
  ["1 child", 1, "woman"],
  ["1 baby", 1, "baby"],
  ["3 babies", 3, "baby"],
  ["Your dog", 1, "dog"],
  ["2 dogs", 2, "dog"],
  ["Bag of money", 1, null],
  ["Your ex's car", 1, null],
])("%s (%i): the voice is %s", (label, people, voice) => {
  expect(getVoice(getCast("bottom", label, people))).toBe(voice);
});

describe("the versions of a sound", () => {
  const VOICES = ["man", "woman", "baby", "dog", "group"];
  const MOODS = ["scared", "relieved"];
  const names = VOICES.flatMap((voice) => MOODS.map((mood) => `${voice}-${mood}`));

  test.each([...names, "hit", "lever", "click"])(
    "%s never plays the same file twice",
    async (name) => {
      const { pickVersion } = await loadPage();
      let before = null;
      for (let play = 0; play < 50; play++) {
        const file = pickVersion(name);
        expect(file).toMatch(new RegExp(`^${name}-\\d$`));
        expect(file).not.toBe(before);
        before = file;
      }
    },
  );

  test.each(["bell", "derail"])("%s has only one file", async (name) => {
    const { pickVersion } = await loadPage();
    expect([pickVersion(name), pickVersion(name)]).toEqual([name, name]);
  });
});

describe("the volume", () => {
  test("the first visit has the sound on, at the loudest", async () => {
    expect((await loadPage()).getVolume()).toBe(100);
  });

  test("it stays after a reload, also with the sound off", async () => {
    const firstVisit = await loadPage();
    firstVisit.setVolume(40);
    firstVisit.saveVolume();
    const secondVisit = await loadPage();
    expect(secondVisit.getVolume()).toBe(40);
    secondVisit.switchSound();
    const thirdVisit = await loadPage();
    expect(thirdVisit.getVolume()).toBe(0);
    thirdVisit.switchSound();
    expect((await loadPage()).getVolume()).toBe(40);
  });

  test("a slide down to 0 turns the sound off, and the button goes back to before the slide", async () => {
    const { getVolume, setVolume, saveVolume, switchSound } = await loadPage();
    for (const step of [60, 30, 5, 0]) {
      setVolume(step);
    }
    saveVolume();
    expect(getVolume()).toBe(0);
    switchSound();
    expect(getVolume()).toBe(100);
  });

  test.each(["500", "-3", "0", "", "loud", "Infinity"])("a saved %j gives 100", async (volume) => {
    stubStorage({ volume });
    expect((await loadPage()).getVolume()).toBe(100);
  });

  test("without storage, it stays until the page reloads", async () => {
    const block = () => {
      throw new Error("The browser blocks site data.");
    };
    vi.stubGlobal("localStorage", { getItem: block, setItem: block });
    const { getVolume, switchSound } = await loadPage();
    expect(getVolume()).toBe(100);
    switchSound();
    expect(getVolume()).toBe(0);
  });
});
