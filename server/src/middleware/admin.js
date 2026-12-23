import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import config from "../config.js";
import { cookieOptions } from "../cookies.js";
import { httpError } from "../errors.js";
import { ONE_HOUR, ONE_YEAR } from "../times.js";

const ADMIN_COOKIE = "adminToken";
const SESSION_HOURS = 8;
// It stays after a logout, and marks a browser that logged in before (see getKnownBrowserId).
const KNOWN_BROWSER_COOKIE = "adminBrowser";

// When the admin last logged out, in milliseconds. Tokens from before it no longer work.
// It is kept in memory only: after a restart, an old token works again until it expires.
let lastLogoutAt = 0;

function hashText(text) {
  return crypto.createHash("sha256").update(text).digest();
}

// The key that signs the cookies. It comes from both secrets, so a new admin password ends every
// session too.
export function getSigningKey() {
  return crypto.createHmac("sha256", config.jwtSecret).update(config.adminPassword).digest();
}

// What the server signed into this cookie, or null when the cookie is missing, expired or changed.
function readToken(req, cookieName) {
  try {
    // Accept only the algorithm that jwt.sign uses, so a token cannot pick a weaker one.
    return jwt.verify(req.cookies[cookieName], getSigningKey(), { algorithms: ["HS256"] });
  } catch {
    return null;
  }
}

export function isCorrectAdminPassword(password) {
  if (typeof password !== "string") {
    return false;
  }

  // Compare hashes, so both values have the same length. timingSafeEqual needs that.
  // timingSafeEqual takes the same time for every input, so an attacker cannot guess the password from response times.
  const givenHash = hashText(password);
  const expectedHash = hashText(config.adminPassword);
  if (crypto.timingSafeEqual(givenHash, expectedHash)) {
    return true;
  }
  return false;
}

// loginAt is in milliseconds. The token's own "iat" is in whole seconds, too coarse to tell
// a login just before a logout from a login just after it.
export function startAdminSession(res) {
  const session = { role: "admin", loginAt: Date.now() };
  const token = jwt.sign(session, getSigningKey(), { expiresIn: `${SESSION_HOURS}h` });
  res.cookie(ADMIN_COOKIE, token, cookieOptions(SESSION_HOURS * ONE_HOUR));

  const browser = { role: "adminBrowser", id: crypto.randomUUID() };
  const browserToken = jwt.sign(browser, getSigningKey(), { expiresIn: "365d" });
  res.cookie(KNOWN_BROWSER_COOKIE, browserToken, cookieOptions(ONE_YEAR));
}

// The ID of a browser that logged in as admin before, or null. The login limit counts its wrong
// passwords apart. It opens no session.
export function getKnownBrowserId(req) {
  const browser = readToken(req, KNOWN_BROWSER_COOKIE);
  if (browser?.role !== "adminBrowser") {
    return null;
  }
  return browser.id;
}

// Ends every admin session, not only the one in this browser.
export function endAdminSession(res) {
  lastLogoutAt = Date.now();
  res.clearCookie(ADMIN_COOKIE, cookieOptions());
}

export function isAdminRequest(req) {
  const session = readToken(req, ADMIN_COOKIE);
  if (session?.role !== "admin" || typeof session.loginAt !== "number") {
    return false;
  }
  if (session.loginAt < lastLogoutAt) {
    return false;
  }
  return true;
}

export function requireAdmin(req, res, next) {
  if (!isAdminRequest(req)) {
    throw httpError(401, "Log in as admin first.");
  }
  next();
}
