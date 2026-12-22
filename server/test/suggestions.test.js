// The ideas of the players, and the check of their text.
import { beforeEach, describe, expect, test } from "vitest";
import app from "../src/app.js";
import { loginAsAdmin, newPlayer, startNewGame } from "./helpers.js";

beforeEach(startNewGame);

describe("POST /api/suggestions", () => {
  test("saves a suggestion that only the admin sees", async () => {
    await newPlayer(app)
      .post("/api/suggestions")
      .send({ text: "  A trolley is heading toward my cat.  " })
      .expect(201);

    const admin = await loginAsAdmin(app);
    const suggestions = await admin.get("/api/admin/suggestions").expect(200);
    expect(suggestions.body.map((suggestion) => suggestion.text)).toEqual([
      "A trolley is heading toward my cat.",
    ]);
  });

  test("rejects an empty suggestion", async () => {
    await newPlayer(app).post("/api/suggestions").send({ text: "   " }).expect(400);
  });

  test("removes control and text-direction characters, and turns a line break into a space", async () => {
    // U+202E flips the text direction, U+2066 starts an isolate, U+0007 rings a bell.
    // 300 characters once they are cleaned, so only the clean text counts for the limit.
    const text = "\u202Eturned\u2066 around\u0007\nnext line\u2069\u202C";
    await newPlayer(app)
      .post("/api/suggestions")
      .send({ text: `${text}${"x".repeat(277)}` })
      .expect(201);

    const admin = await loginAsAdmin(app);
    const suggestions = await admin.get("/api/admin/suggestions").expect(200);
    expect(suggestions.body[0].text).toBe(`turned around next line${"x".repeat(277)}`);
  });

  test("rejects a suggestion of only control and text-direction characters", async () => {
    await newPlayer(app).post("/api/suggestions").send({ text: "\u202E\u0000\u2066" }).expect(400);
  });

  test.each([
    ["zero-width spaces", "\u200B\u200B"],
    ["a byte order mark and a soft hyphen", "\uFEFF\u00AD"],
    ["blank letters of Hangul and braille", "\u3164\u2800"],
  ])("rejects a suggestion of only characters that nobody can see: %s", async (name, text) => {
    await newPlayer(app).post("/api/suggestions").send({ text }).expect(400);
  });

  test("keeps an emoji that is joined from others", async () => {
    const text = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
    await newPlayer(app).post("/api/suggestions").send({ text }).expect(201);

    const admin = await loginAsAdmin(app);
    const suggestions = await admin.get("/api/admin/suggestions").expect(200);
    expect(suggestions.body[0].text).toBe(text);
  });

  test("rejects a suggestion that is too long", async () => {
    await newPlayer(app)
      .post("/api/suggestions")
      .send({ text: "x".repeat(301) })
      .expect(400);
  });
});
