// What holds for every request to the API: unknown paths, the cache, other sites, and a body that the server
// cannot read.
import { beforeEach, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { newPlayer, startNewGame } from "./helpers.js";

beforeEach(startNewGame);

test("unknown API paths return JSON 404", async () => {
  const response = await request(app).get("/api/nope").expect(404);
  expect(response.body.error).toBeTruthy();
});

test("no browser or proxy may keep an answer of the API", async () => {
  const response = await newPlayer(app).get("/api/dilemmas").expect(200);
  expect(response.headers["cache-control"]).toBe("no-store");
});

describe("a change that comes from another site", () => {
  function sendFrom(site) {
    const post = request(app).post("/api/suggestions").send({ text: "My cat" });
    return site ? post.set("Sec-Fetch-Site", site) : post;
  }

  test.each(["cross-site", "same-site", "none"])("is refused: %s", async (site) => {
    await sendFrom(site).expect(403);
  });

  test("but the game's own page, and a browser that does not say it, can send", async () => {
    await sendFrom("same-origin").expect(201);
    await sendFrom(null).expect(201);
  });
});

// The JSON parser's own messages are for developers, such as "Expected property name or '}' in
// JSON at position 1", "request entity too large" and "unsupported charset".
describe("a body that the server cannot read", () => {
  test("answers broken JSON with a plain message", async () => {
    const response = await newPlayer(app)
      .post("/api/suggestions")
      .set("Content-Type", "application/json")
      .send("{broken")
      .expect(400);

    expect(response.body.error).toBe(
      "The server could not read this request. Reload the page and try again.",
    );
  });

  test("answers a body over 10 kB with a plain message", async () => {
    const response = await newPlayer(app)
      .post("/api/suggestions")
      .send({ text: "x".repeat(11000) })
      .expect(413);

    expect(response.body.error).toBe("This request is too big. Send less text and try again.");
  });

  test("answers an unknown charset with a plain message", async () => {
    const response = await newPlayer(app)
      .post("/api/suggestions")
      .set("Content-Type", "application/json; charset=KLINGON")
      .send('{"text":"A dilemma"}')
      .expect(415);

    expect(response.body.error).toBe(
      "The server could not read this request. Reload the page and try again.",
    );
  });

  test("answers an unknown content encoding with a plain message", async () => {
    const response = await newPlayer(app)
      .post("/api/suggestions")
      .set("Content-Type", "application/json")
      .set("Content-Encoding", "br-nope")
      .send('{"text":"A dilemma"}')
      .expect(415);

    expect(response.body.error).toBe(
      "The server could not read this request. Reload the page and try again.",
    );
  });
});
