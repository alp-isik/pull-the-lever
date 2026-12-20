import { beforeEach, describe, expect, test } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { Report, sequelize } from "../src/models/index.js";
import { reportLimit } from "../src/middleware/rateLimits.js";
import { loginAsAdmin } from "./helpers.js";

// Every request in this file comes from one IP address, the key of the rate limits.
const TEST_IP = "127.0.0.1";

const facts = {
  page: "results",
  dilemmaId: 7,
  windowSize: "390 x 844",
  browser: "Chrome 142 on Android",
  theme: "dark",
};

const noFacts = { page: null, dilemmaId: null, windowSize: null, browser: null, theme: null };

beforeEach(async () => {
  await sequelize.sync({ force: true });
  await reportLimit.resetKey(TEST_IP);
});

function sendReport(body) {
  return request(app).post("/api/reports").send(body);
}

async function readReports() {
  const admin = await loginAsAdmin(app);
  const response = await admin.get("/api/admin/reports").expect(200);
  return response.body;
}

describe("POST /api/reports", () => {
  test("saves the text and the facts, and nothing about the player", async () => {
    const sent = await sendReport({ text: "  The tram stopped.  ", ...facts }).expect(201);

    expect(await readReports()).toEqual([
      {
        id: sent.body.id,
        text: "The tram stopped.",
        ...facts,
        createdAt: expect.any(String),
      },
    ]);
  });

  test("saves a report without any facts", async () => {
    await sendReport({ text: "The tram stopped." }).expect(201);
    expect(await readReports()).toMatchObject([{ text: "The tram stopped.", ...noFacts }]);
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
    await sendReport({ text: "The tram stopped.", ...wildFacts }).expect(201);
    expect(await readReports()).toMatchObject([{ text: "The tram stopped.", ...noFacts }]);
  });

  test("keeps the good facts next to a wild one, and ignores unknown fields", async () => {
    const body = { text: "The tram stopped.", ...facts, theme: "red", id: 99, email: "a@b.c" };
    await sendReport(body).expect(201);

    const [report] = await readReports();
    expect(report).toMatchObject({ ...facts, theme: null });
    expect(report.id).not.toBe(99);
    expect(report).not.toHaveProperty("email");
  });

  test("removes control and text-direction characters from the text and the browser", async () => {
    await sendReport({ text: "The\u202E tram\nstopped\u0007", browser: "Chrome\u202E 142" });
    expect(await readReports()).toMatchObject([
      { text: "The tram stopped", browser: "Chrome 142" },
    ]);
  });

  test("keeps HTML and emoji as plain text", async () => {
    const text = "<script>alert(1)</script> 🚋";
    await sendReport({ text }).expect(201);
    expect(await readReports()).toMatchObject([{ text }]);
  });

  test.each([
    ["no body", undefined],
    ["no text", facts],
    ["a blank text", { text: " \n " }],
    ["only hidden characters", { text: "\u202E\u0000" }],
    ["a number", { text: 5 }],
    ["a list", { text: ["The tram stopped."] }],
    ["a text that is too long", { text: "x".repeat(301) }],
  ])("rejects %s", async (name, body) => {
    const response = await sendReport(body).expect(400);
    expect(response.body.error).toBe("Write what went wrong in up to 300 characters.");
    expect(await readReports()).toEqual([]);
  });

  test("accepts a text of 300 characters", async () => {
    await sendReport({ text: "x".repeat(300) }).expect(201);
  });
});

describe("the reports of the admin", () => {
  test("only the admin can list and delete them", async () => {
    const sent = await sendReport({ text: "The tram stopped." }).expect(201);
    await request(app).get("/api/admin/reports").expect(401);
    await request(app).delete(`/api/admin/reports/${sent.body.id}`).expect(401);
    expect(await readReports()).toHaveLength(1);
  });

  test("lists the oldest first, and a delete removes only its own report", async () => {
    const first = await sendReport({ text: "First" });
    await sendReport({ text: "Second" });
    expect((await readReports()).map((report) => report.text)).toEqual(["First", "Second"]);

    const admin = await loginAsAdmin(app);
    await admin.delete(`/api/admin/reports/${first.body.id}`).expect(204);
    expect((await readReports()).map((report) => report.text)).toEqual(["Second"]);
  });

  test("lists 500 at most, the oldest ones", async () => {
    await Report.bulkCreate(
      Array.from({ length: 501 }, (_, index) => ({ text: `Report ${index}` })),
    );
    const reports = await readReports();
    expect(reports).toHaveLength(500);
    expect(reports[0].text).toBe("Report 0");
  });

  test("gives 404 for a report that does not exist, and 400 for a wrong ID", async () => {
    const admin = await loginAsAdmin(app);
    await admin.delete("/api/admin/reports/9999").expect(404);
    await admin.delete("/api/admin/reports/abc").expect(400);
  });
});
