// Players do not log in. At the first vote, the browser gets a random ID in a cookie, and the votes are
// saved under it. Who only reads gets no cookie.
import crypto from "node:crypto";
import { cookieOptions } from "./cookies.js";
import { ONE_YEAR } from "./times.js";

const PLAYER_COOKIE = "playerId";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function isValidPlayerId(value) {
  if (typeof value !== "string") {
    return false;
  }
  if (!UUID_PATTERN.test(value)) {
    return false;
  }
  return true;
}

// null for a browser that has not voted yet. No vote has the ID null, so a search for it finds nothing.
export function readPlayerId(req) {
  const playerId = req.cookies[PLAYER_COOKIE];
  if (!isValidPlayerId(playerId)) {
    return null;
  }
  return playerId;
}

// Only a vote calls this. The game waits for the answer to a vote before it sends the next one, so the
// votes of one game get one ID.
export function startPlayer(res) {
  const playerId = crypto.randomUUID();
  res.cookie(PLAYER_COOKIE, playerId, cookieOptions(ONE_YEAR));
  return playerId;
}

export function forgetPlayer(res) {
  res.clearCookie(PLAYER_COOKIE, cookieOptions());
}
