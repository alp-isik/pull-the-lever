import { afterEach, describe, expect, test, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import config from "../src/config.js";

// Logout has its own test file. Vitest gives each file its own copy of the app, so the
// logout time kept in memory here does not log out the admin in other test files.

const { adminPassword } = config;

afterEach(() => {
  vi.useRealTimers();
  config.adminPassword = adminPassword;
});

// Return the admin cookie as text, so a test can send it again after the logout.
// A supertest agent would drop the cookie when the logout clears it.
async function login() {
  const response = await request(app)
    .post("/api/admin/login")
    .send({ password: process.env.ADMIN_PASSWORD })
    .expect(200);
  // The response can set more cookies. Keep only the admin cookie.
  const adminCookie = response.headers["set-cookie"].find((cookie) =>
    cookie.startsWith("adminToken="),
  );
  return adminCookie.split(";")[0];
}

function logout(cookie) {
  return request(app).post("/api/admin/logout").set("Cookie", cookie).send({});
}

async function isAdmin(cookie) {
  const response = await request(app).get("/api/admin/session").set("Cookie", cookie).expect(200);
  return response.body.isAdmin;
}

test("a new admin password ends the old sessions", async () => {
  const cookie = await login();
  expect(await isAdmin(cookie)).toBe(true);

  config.adminPassword = "another-admin-password";

  expect(await isAdmin(cookie)).toBe(false);
});

describe("POST /api/admin/logout", () => {
  test("refuses the old token after logout, also when a new login comes in the same second", async () => {
    // Only the clock is fake, so the requests still run. A JWT keeps its time in whole seconds,
    // so all three steps below happen in one second. Ten seconds ago, so later logins still work.
    const wholeSecond = Math.floor(Date.now() / 1000) * 1000 - 10_000;
    vi.useFakeTimers({ toFake: ["Date"] });

    vi.setSystemTime(wholeSecond + 200);
    const oldCookie = await login();
    expect(await isAdmin(oldCookie)).toBe(true);

    vi.setSystemTime(wholeSecond + 500);
    await logout(oldCookie).expect(200);
    expect(await isAdmin(oldCookie)).toBe(false);

    vi.setSystemTime(wholeSecond + 800);
    const newCookie = await login();
    expect(await isAdmin(newCookie)).toBe(true);
    expect(await isAdmin(oldCookie)).toBe(false);
  });

  test("a cross-site form post does not log the admin out", async () => {
    const cookie = await login();

    // The admin cookie is SameSite=Lax, so the browser does not send it with a form post
    // from another site. The post comes without a cookie.
    const response = await request(app)
      .post("/api/admin/logout")
      .type("form")
      .send("a=1")
      .expect(200);

    expect(response.body).toEqual({ isAdmin: false });
    expect(await isAdmin(cookie)).toBe(true);
  });

  test("a logout without a valid cookie does not end the admin's session", async () => {
    const cookie = await login();

    await request(app).post("/api/admin/logout").send({}).expect(200);
    await request(app)
      .post("/api/admin/logout")
      .set("Cookie", "adminToken=not-a-real-token")
      .send({})
      .expect(200);

    expect(await isAdmin(cookie)).toBe(true);
  });
});
