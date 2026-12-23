import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { ONE_HOUR } from "../times.js";
import { getKnownBrowserId } from "./admin.js";

const ONE_MINUTE = ONE_HOUR / 60;
const FIFTEEN_MINUTES = ONE_HOUR / 4;

// Limits count requests per IP address. Over the limit, the client gets status 429.

// Stop a script that sends request after request. A whole game is about 50 requests, so many players
// can share one address.
export const apiLimit = rateLimit({
  windowMs: ONE_MINUTE,
  limit: 600,
  message: { error: "Too many requests from your network. Wait a minute and try again." },
});

// Stop password guessing: 20 wrong passwords per address, and then also the right one has to wait, or
// a script could go on guessing until one works. A browser that logged in before has its own count,
// so wrong passwords from somebody else on the same address do not lock the admin out.
export const adminLoginLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 20,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => getKnownBrowserId(req) ?? ipKeyGenerator(req.ip),
  message: { error: "Too many failed logins. Wait 15 minutes and try again." },
});

// Stop one person from filling the suggestion list with spam.
export const suggestionLimit = rateLimit({
  windowMs: ONE_HOUR,
  limit: 10,
  message: { error: "You sent a lot of ideas. Wait an hour and try again." },
});

// Stop one person from filling the report list with spam.
export const reportLimit = rateLimit({
  windowMs: ONE_HOUR,
  limit: 10,
  message: { error: "You sent a lot of reports. Wait an hour and try again." },
});

// Stop one person from stuffing the results with votes from new cookies.
// A player needs a few seconds for each dilemma, so 60 a minute is far above a real game.
export const voteLimit = rateLimit({
  windowMs: ONE_MINUTE,
  limit: 60,
  message: { error: "You're voting too fast. Wait a minute and try again." },
});

// And nobody votes for hours: 300 are 14 whole games from one address.
export const hourlyVoteLimit = rateLimit({
  windowMs: ONE_HOUR,
  limit: 300,
  message: { error: "Too many votes from your network. Wait an hour and try again." },
});
