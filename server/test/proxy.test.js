import { afterEach, describe, expect, test, vi } from "vitest";
import request from "supertest";

// The limits count per address. Behind a hosting proxy, the address of the player is in the header
// X-Forwarded-For: each proxy adds the address it got the request from at the end.

// config.js reads the settings at import, so each call gets its own copy of the app, with all
// limits at zero.
async function startApp(settings) {
  for (const [name, value] of Object.entries(settings)) {
    vi.stubEnv(name, value);
  }
  vi.resetModules();
  const { default: app } = await import("../src/app.js");
  const { sequelize } = await import("../src/models/index.js");
  await sequelize.sync({ force: true });
  return app;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

const FIRST_PLAYER = "203.0.113.1";
const SECOND_PLAYER = "203.0.113.2";
const INNER_PROXY = "10.0.0.7";

// 10 suggestions an hour is the lowest limit.
async function sendSuggestions(app, forwardedFor, count) {
  const statuses = [];
  for (let sent = 0; sent < count; sent++) {
    const response = await request(app)
      .post("/api/suggestions")
      .set("X-Forwarded-For", forwardedFor)
      .send({ text: "My cat" });
    statuses.push(response.status);
  }
  return statuses;
}

describe("the limits behind a proxy", () => {
  test.each([
    ["one proxy", "1", (player) => player],
    ["two proxies", "2", (player) => `${player}, ${INNER_PROXY}`],
  ])("count each player behind %s, also one who makes up addresses", async (name, hops, via) => {
    const app = await startApp({ TRUST_PROXY: hops });

    expect(await sendSuggestions(app, via(FIRST_PLAYER), 10)).toEqual(Array(10).fill(201));
    expect(await sendSuggestions(app, via(FIRST_PLAYER), 1)).toEqual([429]);
    expect(await sendSuggestions(app, via(`198.51.100.9, ${FIRST_PLAYER}`), 1)).toEqual([429]);
    expect(await sendSuggestions(app, via(SECOND_PLAYER), 1)).toEqual([201]);
  });

  test("count all players as one when there is a proxy more than TRUST_PROXY says", async () => {
    const app = await startApp({ TRUST_PROXY: "1" });

    await sendSuggestions(app, `${FIRST_PLAYER}, ${INNER_PROXY}`, 10);
    expect(await sendSuggestions(app, `${SECOND_PLAYER}, ${INNER_PROXY}`, 1)).toEqual([429]);
  });

  test("the log of a live server shows once which address it sees, to check the setting", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const app = await startApp({ TRUST_PROXY: "1", NODE_ENV: "production" });

    await sendSuggestions(app, FIRST_PLAYER, 1);
    await sendSuggestions(app, SECOND_PLAYER, 1);

    expect(log.mock.calls).toEqual([
      [`First player: address ${FIRST_PLAYER}, X-Forwarded-For: ${FIRST_PLAYER}`],
    ]);
  });
});
