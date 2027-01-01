// What players write to the admin: ideas for a dilemma (suggestions), and problems (reports).
import { beforeEach, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { reportLimit, suggestionLimit } from "../src/middleware/rateLimits.js";
import { Message, sequelize } from "../src/models/index.js";
import { loginAsAdmin, TEST_IP } from "./helpers.js";

beforeEach(async () => {
  await sequelize.sync({ force: true });
  await reportLimit.resetKey(TEST_IP);
  await suggestionLimit.resetKey(TEST_IP);
});

function send(kind, body) {
  return request(app).post(`/api/${kind}s`).send(body);
}

async function readList(kind) {
  const admin = await loginAsAdmin(app);
  const response = await admin.get(`/api/admin/${kind}s`).expect(200);
  return response.body;
}

async function readTexts(kind) {
  return (await readList(kind)).map((message) => message.text);
}

describe.each([
  { kind: "suggestion", otherKind: "report", problem: "Write your idea in up to 300 characters." },
  {
    kind: "report",
    otherKind: "suggestion",
    problem: "Write what went wrong in up to 300 characters.",
  },
])("a $kind", ({ kind, otherKind, problem }) => {
  test("is saved without the spaces around it, and shows only in its own list", async () => {
    await send(kind, { text: "  A trolley is heading toward my cat.  " }).expect(201);
    expect(await readTexts(kind)).toEqual(["A trolley is heading toward my cat."]);
    expect(await readList(otherKind)).toEqual([]);
  });

  test("loses control and text-direction characters, and a line break becomes a space", async () => {
    // U+202E flips the text direction, U+2066 starts an isolate, U+0007 rings a bell.
    // 300 characters once they are cleaned, so only the clean text counts for the limit.
    const text = "\u202Eturned\u2066 around\u0007\nnext line\u2069\u202C";
    await send(kind, { text: `${text}${"x".repeat(277)}` }).expect(201);
    expect(await readTexts(kind)).toEqual([`turned around next line${"x".repeat(277)}`]);
  });

  test.each([
    ["HTML", "<script>alert(1)</script> 🚋"],
    ["an emoji that is joined from others", "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}"],
    ["300 characters", "x".repeat(300)],
  ])("keeps %s as it is", async (name, text) => {
    await send(kind, { text }).expect(201);
    expect(await readTexts(kind)).toEqual([text]);
  });

  test.each([
    ["no body", undefined],
    ["no text", { page: "home" }],
    ["a blank text", { text: " \n " }],
    ["only control and text-direction characters", { text: "\u202E\u0000\u2066" }],
    ["zero-width spaces", { text: "\u200B\u200B" }],
    ["a byte order mark and a soft hyphen", { text: "\uFEFF\u00AD" }],
    ["blank letters of Hangul and braille", { text: "\u3164\u2800" }],
    ["a number", { text: 5 }],
    ["a list", { text: ["The tram stopped."] }],
    ["a text that is too long", { text: "x".repeat(301) }],
  ])("is refused with %s", async (name, body) => {
    const response = await send(kind, body).expect(400);
    expect(response.body.error).toBe(problem);
    expect(await readList(kind)).toEqual([]);
  });

  test("only the admin can list and delete it", async () => {
    const sent = await send(kind, { text: "My cat" }).expect(201);
    await request(app).get(`/api/admin/${kind}s`).expect(401);
    await request(app).delete(`/api/admin/${kind}s/${sent.body.id}`).expect(401);
    expect(await readTexts(kind)).toEqual(["My cat"]);
  });

  test("stands in the list by age, and a delete removes only this one", async () => {
    const first = await send(kind, { text: "First" });
    await send(kind, { text: "Second" });
    expect(await readTexts(kind)).toEqual(["First", "Second"]);

    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/${kind}s/${first.body.id}`).expect(204);
    expect(await readTexts(kind)).toEqual(["Second"]);
  });

  test("shows 500 at most, the oldest ones", async () => {
    await Message.bulkCreate(
      Array.from({ length: 501 }, (_, index) => ({ kind, text: `Message ${index}` })),
    );
    const texts = await readTexts(kind);
    expect(texts).toHaveLength(500);
    expect(texts[0]).toBe("Message 0");
  });

  test("gives 404 when it does not exist or is of the other kind, and 400 for a wrong ID", async () => {
    const other = await send(otherKind, { text: "Not this one" }).expect(201);
    const admin = await loginAsAdmin(app);
    for (const id of [9999, other.body.id]) {
      const missing = await admin.delete(`/api/admin/${kind}s/${id}`).expect(404);
      expect(missing.body.error).toBe(`This ${kind} does not exist.`);
    }
    const wrong = await admin.delete(`/api/admin/${kind}s/abc`).expect(400);
    expect(wrong.body.error).toBe(`Send a valid ${kind} ID.`);
    expect(await readTexts(otherKind)).toEqual(["Not this one"]);
  });
});

test("a suggestion is saved without the facts of a report", async () => {
  const sent = await send("suggestion", { text: "My cat", page: "home", theme: "dark" });
  expect(await readList("suggestion")).toEqual([
    { id: sent.body.id, text: "My cat", createdAt: expect.any(String) },
  ]);
});

describe("the facts of a report", () => {
  const facts = {
    page: "results",
    dilemmaId: 7,
    windowSize: "390 x 844",
    browser: "Chrome 142 on Android",
    theme: "dark",
  };

  const noFacts = { page: null, dilemmaId: null, windowSize: null, browser: null, theme: null };

  test("saves the text and the facts, and nothing about the player", async () => {
    const sent = await send("report", { text: "  The tram stopped.  ", ...facts }).expect(201);

    expect(await readList("report")).toEqual([
      {
        id: sent.body.id,
        text: "The tram stopped.",
        ...facts,
        createdAt: expect.any(String),
      },
    ]);
  });

  test("saves a report without any facts", async () => {
    await send("report", { text: "The tram stopped." }).expect(201);
    expect(await readList("report")).toMatchObject([{ text: "The tram stopped.", ...noFacts }]);
  });

  test.each([
    ["other values", { page: "admin", dilemmaId: 0, windowSize: "big", browser: "", theme: "red" }],
    ["an ID too big for the database", { ...noFacts, dilemmaId: 2147483648 }],
    ["other types", { page: ["home"], dilemmaId: {}, windowSize: 390, browser: 142, theme: true }],
    ["null", noFacts],
    [
      "too long values",
      {
        page: "home".repeat(100),
        dilemmaId: "9".repeat(30),
        windowSize: "100000 x 844",
        browser: "x".repeat(61),
        theme: "dark".repeat(100),
      },
    ],
    [
      "names that every object has",
      {
        page: "constructor",
        dilemmaId: "__proto__",
        windowSize: "toString",
        browser: null,
        theme: "constructor",
      },
    ],
  ])("saves the text and drops wild facts: %s", async (name, wildFacts) => {
    await send("report", { text: "The tram stopped.", ...wildFacts }).expect(201);
    expect(await readList("report")).toMatchObject([{ text: "The tram stopped.", ...noFacts }]);
  });

  test("keeps the good facts next to a wild one, and ignores unknown fields", async () => {
    const body = { text: "The tram stopped.", ...facts, theme: "red", id: 99, email: "a@b.c" };
    await send("report", body).expect(201);

    const [report] = await readList("report");
    expect(report).toMatchObject({ ...facts, theme: null });
    expect(report.id).not.toBe(99);
    expect(report).not.toHaveProperty("email");
  });

  test("removes control and text-direction characters from the browser", async () => {
    await send("report", { text: "The tram stopped", browser: "Chrome\u202E 142" });
    expect(await readList("report")).toMatchObject([
      { text: "The tram stopped", browser: "Chrome 142" },
    ]);
  });
});
