import { afterEach, describe, expect, test, vi } from "vitest";
import { checkRequiredSettings } from "../src/config.js";

const strongPassword = "a".repeat(12);
const strongSecret = "b".repeat(32);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test.each(["PORT", "TRUST_PROXY"])("a typo in %s stops the server", async (name) => {
  vi.stubEnv(name, "true");
  // The file reads the numbers when it loads.
  vi.resetModules();

  await expect(import("../src/config.js")).rejects.toThrow(`${name} must be a whole number`);
});

describe("checkRequiredSettings", () => {
  test("accepts a password of 12 characters and a secret of 32", () => {
    vi.stubEnv("ADMIN_PASSWORD", strongPassword);
    vi.stubEnv("JWT_SECRET", strongSecret);

    expect(() => checkRequiredSettings()).not.toThrow();
  });

  test("stops in production without the number of proxies, and takes 0 and 1", () => {
    vi.stubEnv("ADMIN_PASSWORD", strongPassword);
    vi.stubEnv("JWT_SECRET", strongSecret);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TRUST_PROXY", "");
    expect(() => checkRequiredSettings()).toThrow("Missing setting: TRUST_PROXY");

    for (const hops of ["0", "1"]) {
      vi.stubEnv("TRUST_PROXY", hops);
      expect(() => checkRequiredSettings()).not.toThrow();
    }
  });

  test("stops when a setting is missing", () => {
    vi.stubEnv("ADMIN_PASSWORD", "");
    vi.stubEnv("JWT_SECRET", strongSecret);

    expect(() => checkRequiredSettings()).toThrow("Missing settings: ADMIN_PASSWORD");
  });

  test("stops when the admin password is shorter than 12 characters", () => {
    vi.stubEnv("ADMIN_PASSWORD", "a".repeat(11));
    vi.stubEnv("JWT_SECRET", strongSecret);

    expect(() => checkRequiredSettings()).toThrow("ADMIN_PASSWORD is too short");
  });

  test("stops when the JWT secret is shorter than 32 characters", () => {
    vi.stubEnv("ADMIN_PASSWORD", strongPassword);
    vi.stubEnv("JWT_SECRET", "b".repeat(31));

    expect(() => checkRequiredSettings()).toThrow("JWT_SECRET is too short");
  });
});
