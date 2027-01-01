import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import request from "supertest";

// A small stand-in for client/dist, so these tests do not need a client build.
const buildFolder = fs.mkdtempSync(path.join(os.tmpdir(), "pull-the-lever-client-"));
const indexPage = "<!doctype html><title>Pull the Lever</title>";
// Over 1 kB, so compression sends it compressed.
const scriptFile = `console.log("${"x".repeat(2000)}");`;
const frontPage = "<!doctype html><title>Pull the Lever</title><h1>Would you pull the lever?</h1>";
fs.writeFileSync(path.join(buildFolder, "index.html"), indexPage);
fs.writeFileSync(path.join(buildFolder, "front-page.html"), frontPage);
// With the line end of Windows. The hash is of the script with a plain one, as a browser reads it:
// printf 'document.title = "x";\n' | openssl dgst -sha256 -binary | base64
fs.writeFileSync(path.join(buildFolder, "theme.js"), 'document.title = "x";\r\n');
const THEME_SCRIPT_HASH = "1z6GFBoFXggQfwouAmSbO6pSA/pGrAqiqanpL6clC2g=";
fs.mkdirSync(path.join(buildFolder, "assets"));
fs.writeFileSync(path.join(buildFolder, "assets", "index-Ab12Cd34.js"), scriptFile);
process.env.CLIENT_BUILD_FOLDER = buildFolder;

// Import the app after the setting above, because the config reads it at import.
const { default: app } = await import("../src/app.js");

afterAll(() => {
  fs.rmSync(buildFolder, { recursive: true, force: true });
});

describe("the built client", () => {
  test("serves the front page with its texts and no cache", async () => {
    const response = await request(app).get("/").expect(200);
    expect(response.text).toBe(frontPage);
    expect(response.headers["cache-control"]).toBe("no-cache");
  });

  test("allows no script inside a page but theme.js", async () => {
    const response = await request(app).get("/").expect(200);
    const policy = response.headers["content-security-policy"].split(";");
    const scriptRule = policy.find((rule) => rule.startsWith("script-src "));
    expect(scriptRule).toBe(`script-src 'self' 'sha256-${THEME_SCRIPT_HASH}'`);
  });

  test("serves each other page of the game with index.html and no cache", async () => {
    for (const page of ["/play", "/suggest", "/report", "/privacy", "/admin", "/play/"]) {
      const response = await request(app).get(page).expect(200);
      expect(response.text).toBe(indexPage);
      expect(response.headers["cache-control"]).toBe("no-cache");
    }
  });

  test("serves index.html with 404 for a page that does not exist", async () => {
    for (const page of ["/nope", "/play/extra", "/admin/users"]) {
      const response = await request(app).get(page).expect(404);
      expect(response.text).toBe(indexPage);
      expect(response.headers["cache-control"]).toBe("no-cache");
    }
  });

  test("keeps the JSON 404 for an unknown API path", async () => {
    const response = await request(app).get("/api/nope").expect(404);
    expect(response.body.error).toBe("This API endpoint does not exist.");
  });

  test("gives 404, not the page, for a missing file", async () => {
    const response = await request(app).get("/assets/missing-Zz99.js").expect(404);
    expect(response.text).not.toBe(indexPage);
  });

  test("does not say where its files are when the page itself is missing", async () => {
    const indexFile = path.join(buildFolder, "index.html");
    fs.renameSync(indexFile, `${indexFile}.away`);
    const response = await request(app).get("/play").expect(404);
    fs.renameSync(`${indexFile}.away`, indexFile);

    expect(response.body.error).toBe("The server could not find this.");
  });

  test("caches the hashed files in assets for a year", async () => {
    const response = await request(app).get("/assets/index-Ab12Cd34.js").expect(200);
    expect(response.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
  });

  test.each([
    ["gzip", "gzip"],
    ["gzip, deflate, br, zstd", "br"],
  ])("compresses the response for a browser that accepts %s with %s", async (accepted, used) => {
    const response = await request(app)
      .get("/assets/index-Ab12Cd34.js")
      .set("Accept-Encoding", accepted)
      .expect(200);
    expect(response.headers["content-encoding"]).toBe(used);
    expect(response.text).toBe(scriptFile);
  });
});
