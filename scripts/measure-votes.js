// Measures how many votes the server saves in a second: 100 players vote at the same time through the real API.
// Each one plays game after game, as a new player each time. The server runs in a process of its own, with a new
// database in a file, as on the live site. At the end, every vote that the server accepted must be in that file.
// Run: npm run speed:votes
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const PLAYERS = 100;
const SECONDS = 10;

const serverFile = path.resolve(import.meta.dirname, "..", "server", "src", "server.js");
const databaseFolder = mkdtempSync(path.join(tmpdir(), "pull-the-lever-votes-"));
const databaseFile = path.join(databaseFolder, "game.db");

// The time in milliseconds of each answer, the votes that the server accepted, and what went wrong.
const answerTimes = [];
const acceptedVotes = [];
const errors = [];
let gamesStarted = 0;

async function findFreePort() {
  const server = net.createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  server.close();
  await once(server, "close");
  return port;
}

// Returns the process of the server when it takes requests. It adds the starter dilemmas by itself.
async function startServer(port) {
  const server = spawn(process.execPath, [serverFile], {
    stdio: ["ignore", "pipe", "inherit"],
    env: {
      ...process.env,
      PORT: port,
      DATABASE_FILE: databaseFile,
      NODE_ENV: "production",
      ADMIN_PASSWORD: "test-admin-password",
      JWT_SECRET: "test-jwt-secret-of-32-characters",
      // The server believes the address in X-Forwarded-For, so each player has an own one and stays under the limits.
      TRUST_PROXY: "1",
    },
  });
  for await (const text of server.stdout.setEncoding("utf8").iterator({ destroyOnReturn: false })) {
    if (text.includes("Server runs on")) {
      server.stdout.resume();
      return server;
    }
  }
  throw new Error("The server did not start.");
}

// One new player answers every dilemma, until endTime.
async function playGame(origin, dilemmas, endTime) {
  const game = gamesStarted++;
  const address = `10.${(game >> 16) & 255}.${(game >> 8) & 255}.${game & 255}`;
  let cookie = "";

  for (const dilemma of dilemmas) {
    const startTime = performance.now();
    if (startTime >= endTime) {
      return;
    }
    const optionId = dilemma.options[Math.floor(Math.random() * 2)].id;
    const response = await fetch(`${origin}/api/dilemmas/${dilemma.id}/votes`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-For": address, Cookie: cookie },
      body: JSON.stringify({ optionId }),
    });
    const answer = await response.json();
    answerTimes.push(performance.now() - startTime);
    if (!response.ok) {
      errors.push(`${response.status} ${answer.error}`);
      return;
    }

    // The first vote gives the player a cookie: "playerId=<id>; Max-Age=...".
    cookie ||= response.headers.get("set-cookie").split(";")[0];
    acceptedVotes.push(`${cookie.split("=")[1]} ${dilemma.id} ${optionId}`);
  }
}

async function keepPlaying(origin, dilemmas, endTime) {
  while (performance.now() < endTime) {
    try {
      await playGame(origin, dilemmas, endTime);
    } catch (error) {
      errors.push(`No answer: ${error.cause?.code ?? error.message}`);
    }
  }
}

// The accepted votes that are not in the database file.
function findLostVotes() {
  const database = new DatabaseSync(databaseFile, { readOnly: true });
  const rows = database.prepare("SELECT playerId, dilemmaId, optionId FROM Votes").all();
  database.close();
  const savedVotes = new Set(rows.map((row) => `${row.playerId} ${row.dilemmaId} ${row.optionId}`));
  return acceptedVotes.filter((vote) => !savedVotes.has(vote));
}

let server;
try {
  const port = await findFreePort();
  server = await startServer(port);
  const origin = `http://127.0.0.1:${port}`;
  const dilemmas = await (await fetch(`${origin}/api/dilemmas`)).json();

  console.log(`${PLAYERS} players vote at the same time for ${SECONDS} seconds ...`);
  const startTime = performance.now();
  const endTime = startTime + SECONDS * 1000;
  await Promise.all(Array.from({ length: PLAYERS }, () => keepPlaying(origin, dilemmas, endTime)));
  const seconds = (performance.now() - startTime) / 1000;

  const lostVotes = findLostVotes();
  answerTimes.sort((first, second) => first - second);
  const slowTime = answerTimes[Math.ceil(answerTimes.length * 0.95) - 1];
  console.log(`Votes per second:                ${Math.round(acceptedVotes.length / seconds)}`);
  console.log(`95 of 100 answers come within:   ${Math.round(slowTime)} ms`);
  console.log(`Errors:                          ${errors.length}`, [...new Set(errors)].join(", "));
  console.log(`Accepted votes that got lost:    ${lostVotes.length} of ${acceptedVotes.length}`);
  if (acceptedVotes.length === 0 || errors.length > 0 || lostVotes.length > 0) {
    process.exitCode = 1;
  }
} finally {
  if (server?.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
  rmSync(databaseFolder, { recursive: true, force: true });
}
