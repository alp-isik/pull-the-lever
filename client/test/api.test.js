// What the pages get from client/src/api.js when an answer goes wrong.
import { once } from "node:events";
import http from "node:http";
import { afterEach, expect, test, vi } from "vitest";
import { deleteDilemma, getDilemmas } from "../src/api.js";

const SERVER_DOWN = "Could not reach the server. Check your connection and try again.";

let server;

// handle(req, res) answers every request.
async function startServer(handle) {
  server = http.createServer(handle).listen(0, "127.0.0.1");
  await once(server, "listening");
  const realFetch = fetch;
  vi.stubGlobal("fetch", (path, options) =>
    realFetch(`http://127.0.0.1:${server.address().port}${path}`, options),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  server.close();
});

test("an answer that breaks off gets our message, not the browser's", async () => {
  await startServer((req, res) => {
    res.writeHead(200, { "Content-Length": 1000 });
    res.write('[{"id":1,');
    setTimeout(() => res.destroy(), 50);
  });
  await expect(getDilemmas()).rejects.toThrow(SERVER_DOWN);
});

test("an answer that is not JSON is an error without a status, also with status 404", async () => {
  await startServer((req, res) => res.writeHead(404).end("<h1>Not here</h1>"));
  const error = await getDilemmas().catch((reason) => reason);
  expect(error.message).toBe(SERVER_DOWN);
  expect(error.status).toBeUndefined();
});

test("an answer without a body, as after a delete, is fine", async () => {
  await startServer((req, res) => res.writeHead(204).end());
  // A thrown error fails the test.
  await deleteDilemma(1);
});

test("an error from our server keeps its message and its status", async () => {
  await startServer((req, res) => res.writeHead(429).end('{"error":"Wait a minute."}'));
  const error = await getDilemmas().catch((reason) => reason);
  expect(error).toMatchObject({ message: "Wait a minute.", status: 429 });
});

// A host answers for the server when that is down or starts again, in its own form.
test.each([
  [502, '{"status":"error","code":502,"message":"Application failed to respond"}'],
  [404, '{"message":"Not found"}'],
  [401, '{"error":{"code":"unauthorized"}}'],
  [503, "null"],
])(
  "an error that is not from our server, %i %s: our message, and no status",
  async (status, body) => {
    await startServer((req, res) => res.writeHead(status).end(body));
    const error = await getDilemmas().catch((reason) => reason);
    expect(error.message).toBe(SERVER_DOWN);
    expect(error.status).toBeUndefined();
  },
);

// What public/early.js leaves for the app: the list, or null when its request failed.
test("the first call takes the early list, and the next one asks the server", async () => {
  await startServer((req, res) => res.end('["from the server"]'));
  globalThis.earlyDilemmas = Promise.resolve(["early"]);
  expect(await getDilemmas()).toEqual(["early"]);
  expect(await getDilemmas()).toEqual(["from the server"]);
});

test("an early request that failed: the app asks again", async () => {
  await startServer((req, res) => res.end('["from the server"]'));
  globalThis.earlyDilemmas = Promise.resolve(null);
  expect(await getDilemmas()).toEqual(["from the server"]);
});
