// The sounds of the game (client/src/sounds.js), without a browser: the voices of the people on a
// track, the versions of a sound, and the saved volume. What plays when in the
// browser: browser-tests/sounds/.
import { readdirSync } from "node:fs";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { getCast } from "../src/components/scene/cast/cast.js";
import { getVoices } from "../src/components/scene/sound/voices.js";
import { stubStorage } from "./helpers.js";

// The module as a page has it after a load: it knows nothing of the page before.
async function loadPage() {
  vi.resetModules();
  return import("../src/sounds.js");
}

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", {});
  stubStorage();
});

function getLabelVoices(label, people) {
  return getVoices(getCast("bottom", label, people));
}

const DOLLS = readdirSync(new URL("../src/assets/scene/dolls/tied/", import.meta.url));
const VOICE_FILES = readdirSync(new URL("../src/assets/sounds/voices/", import.meta.url));

describe("the voice of each person", () => {
  test.each(DOLLS)("%s has a voice with files for its fright", (doll) => {
    const [{ file }] = getVoices([doll]);
    expect(VOICE_FILES).toContain(`${file}-scared-1.mp3`);
    expect(VOICE_FILES).toContain(`${file}-scared-2.mp3`);
  });

  test("no two dolls sound the same: another file, or a pitch that is at least 3% away", () => {
    const voices = DOLLS.map((doll) => getVoices([doll])[0]);
    for (const { name, file, pitch } of voices) {
      const near = voices.filter(
        (other) =>
          other.name !== name && other.file === file && Math.abs(other.pitch - pitch) < 0.03,
      );
      expect(near, name).toEqual([]);
    }
  });

  test("every grown woman is heard higher than every man", () => {
    // The measured pitch of the fright in each file, in Hz.
    const FRIGHT_HZ = { deep: 183, man: 250, young: 327, woman: 296, old: 286 };
    const WOMEN = ["woman", "old"];
    const grownUps = DOLLS.map((doll) => getVoices([doll])[0]).filter(
      ({ file }) => file in FRIGHT_HZ,
    );
    const getHz = ({ file, pitch }) => FRIGHT_HZ[file] * pitch;
    const women = grownUps.filter(({ file }) => WOMEN.includes(file)).map(getHz);
    const men = grownUps.filter(({ file }) => !WOMEN.includes(file)).map(getHz);
    expect(Math.min(...women)).toBeGreaterThan(Math.max(...men));
  });

  test.each([
    ["1 person", 1, ["man"]],
    ["You", 1, ["young"]],
    ["1 teenager", 1, ["young"]],
    ["Your mom", 1, ["woman"]],
    ["Your grandma", 1, ["old"]],
    ["1 child", 1, ["child"]],
    ["1 baby", 1, ["baby"]],
    ["Your dog", 1, ["dog"]],
    ["2 passengers", 2, ["man", "man"]],
    ["5 people", 5, ["man", "man", "woman", "young", "woman"]],
    ["3 influencers", 3, ["woman", "young", "young"]],
    ["Family of 5", 5, ["woman", "child", "deep", "child", "child"]],
    ["Bag of money", 1, []],
    ["Your ex's car", 1, []],
  ])("%s (%i): one voice for each person, %j", (label, people, files) => {
    expect(getLabelVoices(label, people).map(({ file }) => file)).toEqual(files);
  });

  test.each([
    "5 people",
    "5 workers",
    "5 babies",
    "5 influencers",
    "Family of 5",
    "5 old women",
    "5 dogs",
  ])("%s: five of them with five voices", (label) => {
    const voices = getLabelVoices(label, 5).map(({ file, pitch }) => `${file} ${pitch}`);
    expect(new Set(voices).size).toBe(5);
  });
});

test("no voice file stays that no doll speaks with", () => {
  const files = new Set(DOLLS.map((doll) => getVoices([doll])[0].file));
  const unused = VOICE_FILES.filter((name) => {
    const [file, mood] = name.split("-");
    return !files.has(file) || mood !== "scared";
  });
  expect(unused).toEqual([]);
});

describe("the versions of a sound", () => {
  const voices = new Set(VOICE_FILES.map((file) => file.split("-")[0]));
  const names = [...voices].map((voice) => `${voice}-scared`);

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

  test("two people with the same files each have a row of their own", async () => {
    const { pickVersion } = await loadPage();
    const heard = { mother: [], nurse: [] };
    for (let play = 0; play < 50; play++) {
      for (const who of ["mother", "nurse"]) {
        heard[who].push(pickVersion("woman-scared", who));
      }
    }
    for (const files of Object.values(heard)) {
      expect(files.every((file, index) => file !== files[index - 1])).toBe(true);
    }
  });

  test.each(["bell", "derail"])("%s has only one file", async (name) => {
    const { pickVersion } = await loadPage();
    expect([pickVersion(name), pickVersion(name)]).toEqual([name, name]);
  });
});

describe("the tape of a rewind", () => {
  // Read from the speed of the tape in the two files: how fast it runs after so many seconds of rewind, and where in
  // the file of the stop it is as fast.
  test.each([
    { rewindSeconds: 0.88, speed: 2.69, stopsFrom: 0.419 },
    { rewindSeconds: 1.2, speed: 3.49, stopsFrom: 0.292 },
    { rewindSeconds: 1.5, speed: 4.2, stopsFrom: 0.145 },
    { rewindSeconds: 1.8, speed: 4.84, stopsFrom: 0 },
    { rewindSeconds: 2.6, speed: 4.84, stopsFrom: 0 },
  ])(
    "after $rewindSeconds seconds the stop starts at $speed times the speed",
    async ({ rewindSeconds, stopsFrom }) => {
      vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
      const { getTapeStopOffset } = await import("../src/components/scene/sound/driveSounds.js");
      const lateSeconds = getTapeStopOffset(rewindSeconds) - stopsFrom;
      // Further off is a jump in the pitch that people hear.
      expect(Math.abs(lateSeconds)).toBeLessThan(0.02);
    },
  );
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

  test("down to 0 step by step, saved at each step, as with the arrow keys", async () => {
    stubStorage({ volume: "60" });
    const { getVolume, rememberVolume, setVolume, saveVolume, switchSound } = await loadPage();
    rememberVolume();
    for (const step of [40, 20, 5, 0]) {
      setVolume(step);
      saveVolume();
    }
    switchSound();
    expect(getVolume()).toBe(60);
    switchSound();
    expect((await loadPage()).getVolume()).toBe(0);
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
