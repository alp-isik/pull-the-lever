// Helpers that several test files share. Each test file passes in its own app, so its rate
// limits and its logout time stay its own.
import request from "supertest";
import { createDilemma } from "../src/services/dilemmas.js";

// A supertest agent keeps cookies between requests, like one browser.
export async function loginAsAdmin(app) {
  const admin = request.agent(app);
  await admin.post("/api/admin/login").send({ password: process.env.ADMIN_PASSWORD }).expect(200);
  return admin;
}

export function createFiveOrOneDilemma() {
  return createDilemma(
    "Five or one?",
    { trackLabel: "5 people", peopleOnTrack: 5 },
    { trackLabel: "1 person", peopleOnTrack: 1 },
  );
}
