import { afterEach, describe, expect, test, vi } from "vitest";
import request from "supertest";

// The Content Security Policy that the server sends with NODE_ENV set to this value.
// config.js reads NODE_ENV at import, so each call imports its own copy of the app.
async function getContentSecurityPolicy(nodeEnv) {
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.resetModules();
  const { default: app } = await import("../src/app.js");
  const response = await request(app).get("/api/nope");
  return response.headers["content-security-policy"];
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("the Content Security Policy", () => {
  test("does not send the page's files to https outside production", async () => {
    // Empty, as in .env.example: a local run over http, also on a home network address.
    const policy = await getContentSecurityPolicy("");

    expect(policy).not.toContain("upgrade-insecure-requests");
    // The rest of the policy stays.
    expect(policy).toContain("script-src 'self'");
  });

  test("sends the page's files to https in production", async () => {
    const policy = await getContentSecurityPolicy("production");

    expect(policy).toContain("upgrade-insecure-requests");
    expect(policy).toContain("script-src 'self'");
  });
});
