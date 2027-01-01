import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import config from "../config.js";
import { cookieOptions, ONE_HOUR } from "../cookies.js";
import { httpError } from "../errors.js";

const ADMIN_COOKIE = "adminToken";
const SESSION_HOURS = 8;

// When the admin last logged out, in milliseconds. Tokens from before it no longer work.
// It is kept in memory only: after a restart, an old token works again until it expires.
let lastLogoutAt = 0;

function hashText(text) {
  return crypto.createHash("sha256").update(text).digest();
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
  const token = jwt.sign({ role: "admin", loginAt: Date.now() }, config.jwtSecret, {
    expiresIn: `${SESSION_HOURS}h`,
  });
  res.cookie(ADMIN_COOKIE, token, cookieOptions(SESSION_HOURS * ONE_HOUR));
}

// Ends every admin session, not only the one in this browser.
export function endAdminSession(res) {
  lastLogoutAt = Date.now();
  res.clearCookie(ADMIN_COOKIE, cookieOptions());
}

export function isAdminRequest(req) {
  const token = req.cookies[ADMIN_COOKIE];
  if (!token) {
    return false;
  }

  try {
    // Accept only the algorithm that jwt.sign uses, so a token cannot pick a weaker one.
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    if (payload.role !== "admin" || typeof payload.loginAt !== "number") {
      return false;
    }
    if (payload.loginAt < lastLogoutAt) {
      return false;
    }
    return true;
  } catch {
    // The token is expired or was changed.
    return false;
  }
}

export function requireAdmin(req, res, next) {
  if (!isAdminRequest(req)) {
    throw httpError(401, "Log in as admin first.");
  }
  next();
}
