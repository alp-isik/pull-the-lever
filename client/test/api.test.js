// What the pages get from client/src/api.js when an answer goes wrong.
import { once } from "node:events";
import http from "node:http";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  deleteDilemma,
  deletePlayer,
  getDilemmas,
  getPlayerSummary,
  sendVote,
} from "../src/api.js";

const SERVER_DOWN = "Couldn't reach the server. Check your connection and try again.";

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
  vi.restoreAllMocks();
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

// Without the vote, the question would be open again on the page.
test.each([
  ["the list of dilemmas", getDilemmas],
  ["the summary", getPlayerSummary],
])("%s waits for a vote that is on its way, also for one that fails", async (_, read) => {
  let requests = [];
  let answerVote;
  await startServer((req, res) => {
    requests.push(req.method);
    if (req.method === "POST") {
      answerVote = (status) => res.writeHead(status).end('{"error":"Not saved."}');
      return;
    }
    res.end("{}");
  });
  for (const status of [200, 500]) {
    requests = [];
    const vote = sendVote(1, 2).catch(() => {});
    await vi.waitFor(() => expect(requests).toEqual(["POST"]));
    const answer = read();
    // Longer than a request to this PC takes.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(requests).toEqual(["POST"]);
    answerVote(status);
    await Promise.all([vote, answer]);
    expect(requests).toEqual(["POST", "GET"]);
  }
});

// A vote that the server saves after the delete would stay there.
describe("a delete of the player's answers", () => {
  // The requests that the server got so far, and the answers that wait: call one to send it.
  let requests;
  let answers;

  async function startSlowServer() {
    requests = [];
    answers = [];
    await startServer((req, res) => {
      requests.push(req.method);
      if (req.method === "DELETE") {
        res.writeHead(204).end();
        return;
      }
      answers.push((status = 200) => res.writeHead(status).end('{"error":"Not saved."}'));
    });
  }
  const waitForRequests = (count) => vi.waitFor(() => expect(requests).toHaveLength(count));
  // Longer than a request to this PC takes.
  const waitABit = () => new Promise((resolve) => setTimeout(resolve, 100));

  test("waits for a vote that is on its way", async () => {
    await startSlowServer();
    const vote = sendVote(1, 2);
    await waitForRequests(1);
    const deleted = deletePlayer();
    await waitABit();
    expect(requests).toHaveLength(1);
    answers[0]();
    await Promise.all([vote, deleted]);
    expect(requests.at(-1)).toBe("DELETE");
  });

  test("waits for the vote that the player sends again after one that failed", async () => {
    await startSlowServer();
    const failed = sendVote(1, 2).catch(() => {});
    await waitForRequests(1);
    answers[0](500);
    await failed;
    const vote = sendVote(1, 2);
    await waitForRequests(2);
    const deleted = deletePlayer();
    await waitABit();
    expect(requests).toEqual(["POST", "POST"]);
    answers[1]();
    await Promise.all([vote, deleted]);
    expect(requests).toEqual(["POST", "POST", "DELETE"]);
  });

  test("goes out also when the vote never gets an answer", async () => {
    // A vote gives up after 0.2 seconds here, and not after 15.
    const { timeout } = AbortSignal;
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => timeout.call(AbortSignal, 200));
    await startSlowServer();
    const vote = sendVote(1, 2).catch((error) => error.message);
    await waitForRequests(1);
    await deletePlayer();
    expect(await vote).toBe(SERVER_DOWN);
    expect(requests).toEqual(["POST", "DELETE"]);
  });

  // What the page does with the player's answers, by the request that it sends.
  test.each([
    ["a new vote", "POST", () => sendVote(1, 2)],
    ["the list of dilemmas", "GET", getDilemmas],
    ["the summary", "GET", getPlayerSummary],
  ])("%s waits for a delete that still runs", async (_, method, send) => {
    let answerDelete;
    requests = [];
    await startServer((req, res) => {
      requests.push(req.method);
      if (req.method === "DELETE") {
        answerDelete = (status) => res.writeHead(status).end();
        return;
      }
      res.end("{}");
    });
    // Also after a delete that fails.
    for (const status of [204, 500]) {
      requests.length = 0;
      const deleted = deletePlayer().catch(() => {});
      await waitForRequests(1);
      const sent = send();
      await waitABit();
      expect(requests).toEqual(["DELETE"]);
      answerDelete(status);
      await Promise.all([deleted, sent]);
      expect(requests).toEqual(["DELETE", method]);
    }
  });

  test("goes out at once when no vote is on its way", async () => {
    await startSlowServer();
    await deletePlayer();
    expect(requests).toEqual(["DELETE"]);
  });
});
