// Which tram a game gets (client/src/components/scene/tram/trams.js).
import { beforeEach, describe, expect, test, vi } from "vitest";
import sizes from "../src/assets/scene/sizes.json" with { type: "json" };
import { TRAMS } from "../src/components/scene/tram/trams.js";
import { stubStorage } from "./helpers.js";

// The module as a page has it after a load: it knows nothing of the page before.
async function loadPage() {
  vi.resetModules();
  return import("../src/components/scene/tram/trams.js");
}

beforeEach(() => {
  vi.unstubAllGlobals();
  stubStorage();
});

describe("the tram of a game", () => {
  test("a new player gets one of the trams", async () => {
    const { getTram } = await loadPage();
    expect(["istanbul", "oslo", "lisbon", "melbourne", "countryside"]).toContain(getTram());
  });

  test("every tram can come", async () => {
    const seen = new Set();
    for (const random of [0, 0.2, 0.4, 0.6, 0.99]) {
      stubStorage();
      vi.spyOn(Math, "random").mockReturnValueOnce(random);
      const { getTram } = await loadPage();
      seen.add(getTram());
    }
    expect([...seen].sort()).toEqual(["countryside", "istanbul", "lisbon", "melbourne", "oslo"]);
  });

  test("it stays after a reload", async () => {
    const before = (await loadPage()).getTram();
    for (let reload = 0; reload < 20; reload++) {
      expect((await loadPage()).getTram()).toBe(before);
    }
  });

  test("a change never gives the same tram, and the new one stays after a reload", async () => {
    const { getTram, changeTram } = await loadPage();
    for (let change = 0; change < 50; change++) {
      const before = getTram();
      const next = changeTram();
      expect(next).not.toBe(before);
      expect(getTram()).toBe(next);
    }
    const last = getTram();
    expect((await loadPage()).getTram()).toBe(last);
  });

  test("the next one goes through the list and around", async () => {
    const { getNextTram } = await loadPage();
    expect(TRAMS.map(getNextTram)).toEqual([...TRAMS.slice(1), TRAMS[0]]);
  });

  test("a kept one, such as the crashed one after a rewind, stays after a reload", async () => {
    stubStorage({ tram: "oslo" });
    const { changeTram, getTram, keepTram } = await loadPage();
    changeTram();
    keepTram("oslo");
    expect(getTram()).toBe("oslo");
    expect((await loadPage()).getTram()).toBe("oslo");
  });

  test("a saved name that is no tram gives a new one", async () => {
    stubStorage({ tram: "atlantis" });
    const { getTram } = await loadPage();
    expect(TRAMS).toContain(getTram());
  });

  test("without storage, it stays until the page reloads", async () => {
    const block = () => {
      throw new Error("The browser blocks site data.");
    };
    vi.stubGlobal("localStorage", { getItem: block, setItem: block });
    const { getTram, changeTram } = await loadPage();
    const tram = getTram();
    expect(TRAMS).toContain(tram);
    expect(getTram()).toBe(tram);
    expect(changeTram()).not.toBe(tram);
  });
});

// The scene measures the views of one tram for all of them.
test.each(TRAMS)("%s has the same pictures as the others", (tram) => {
  for (const name of ["view-0", "view-15", "view-30", "view-45", "wreck"]) {
    expect(sizes.sprites[`tram/${tram}/${name}`]).toBeDefined();
    expect(sizes.sprites[`tram/${tram}/${name}`]).toEqual(sizes.sprites[`tram/istanbul/${name}`]);
  }
});
