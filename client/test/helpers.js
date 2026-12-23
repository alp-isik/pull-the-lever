// Helpers that several test files share.
import { vi } from "vitest";

// A browser's storage with these values in it.
export function stubStorage(values = {}) {
  const items = new Map(Object.entries(values));
  vi.stubGlobal("localStorage", {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  });
}
