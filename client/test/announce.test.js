import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ALERT_REGION_ID, announce, STATUS_REGION_ID } from "../src/browser/announce.js";

// Long enough for a screen reader to notice the text.
const READ_MS = 1000;
const LONG_AFTER_MS = 60000;

let regions;

beforeEach(() => {
  vi.useFakeTimers();
  regions = { [STATUS_REGION_ID]: { textContent: "" }, [ALERT_REGION_ID]: { textContent: "" } };
  vi.stubGlobal("document", { getElementById: (id) => regions[id] });
});

afterEach(() => {
  vi.runAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("a message goes away again, so nobody finds an old error later", () => {
  announce("Could not reach the server.", true);
  announce("Thanks!");
  vi.advanceTimersByTime(READ_MS);
  expect(regions[ALERT_REGION_ID].textContent).toBe("Could not reach the server.");
  expect(regions[STATUS_REGION_ID].textContent).toBe("Thanks!");

  vi.advanceTimersByTime(LONG_AFTER_MS);
  expect(regions[ALERT_REGION_ID].textContent).toBe("");
  expect(regions[STATUS_REGION_ID].textContent).toBe("");
});

test("a new message stays its full time, also right after another one", () => {
  announce("The first one");
  vi.advanceTimersByTime(6900);
  announce("The second one");
  vi.advanceTimersByTime(READ_MS);
  expect(regions[STATUS_REGION_ID].textContent).toBe("The second one");
});

test("two messages at the same moment are read one after the other", () => {
  announce("Your vote counts.");
  announce("70% agreed.");
  vi.advanceTimersByTime(READ_MS);
  expect(regions[STATUS_REGION_ID].textContent).toBe("Your vote counts. 70% agreed.");
});
