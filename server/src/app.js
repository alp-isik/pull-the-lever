import fs from "node:fs";
import path from "node:path";
import express from "express";
import compression from "compression";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import config from "./config.js";
import { handleErrors, httpError } from "./errors.js";
import { identifyPlayer } from "./middleware/player.js";
import { apiLimit } from "./middleware/rateLimits.js";
import dilemmasRouter from "./routes/dilemmas.js";
import playersRouter from "./routes/players.js";
import suggestionsRouter from "./routes/suggestions.js";
import reportsRouter from "./routes/reports.js";
import adminRouter from "./routes/admin.js";
import { pagePaths } from "../../client/src/pagePaths.js";

// The pages of the React app, such as "/play". They get index.html with status 200.
const clientPages = Object.values(pagePaths);

// A page route such as /play has no file extension. A file such as /assets/app.js has one.
function isPageRoute(req) {
  if (path.extname(req.path) === "") {
    return true;
  }
  return false;
}

// no-cache: the browser asks each time if index.html changed, so a new build shows at once.
function sendIndexPage(res, status) {
  res.status(status).sendFile(path.join(config.clientBuildFolder, "index.html"), {
    headers: { "Cache-Control": "no-cache" },
  });
}

const app = express();

if (config.trustProxyHops > 0) {
  // Read the player's real IP address from the proxy's X-Forwarded-For header.
  app.set("trust proxy", config.trustProxyHops);
}

// helmet sets security headers, for example a Content Security Policy that blocks scripts from other sites.
// It also removes the X-Powered-By header.
// The policy's upgrade-insecure-requests makes the browser ask for every file over https. Only
// production has https. Over plain http, such as a phone test on the home network, each file
// would fail and the page would stay blank. null takes a rule out of helmet's defaults, [] keeps it.
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { upgradeInsecureRequests: config.isProduction ? [] : null },
    },
  }),
);
app.use(compression());
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// One line in the log after each start: the address that the server sees for the first player.
// docs/setup.md says how to check TRUST_PROXY with it.
let isAddressLogged = false;
function logFirstAddress(req, res, next) {
  if (config.isProduction && !isAddressLogged) {
    isAddressLogged = true;
    const forwardedFor = req.get("X-Forwarded-For") ?? "none";
    console.log(`First player: address ${req.ip}, X-Forwarded-For: ${forwardedFor}`);
  }
  next();
}

// The browser says where a request comes from. Another site must not change anything here.
// Browsers leave this header out over plain http, and other programs do not send it.
function refuseOtherSites(req, res, next) {
  const site = req.get("Sec-Fetch-Site");
  if (req.method !== "GET" && site !== undefined && site !== "same-origin") {
    throw httpError(403, "This request came from another site.");
  }
  next();
}

// The answers are about one player or the admin, and change all the time.
function forbidStoring(req, res, next) {
  res.set("Cache-Control", "no-store");
  next();
}

app.use("/api", logFirstAddress, apiLimit, refuseOtherSites, forbidStoring);
// Only these two need to know the player. A page sends other requests at the same moment, and if those
// answers had a player ID too, the last one would win and the votes under the first one would be lost.
app.use("/api/dilemmas", identifyPlayer, dilemmasRouter);
app.use("/api/players", identifyPlayer, playersRouter);
app.use("/api/suggestions", suggestionsRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/admin", adminRouter);
app.use("/api", () => {
  throw httpError(404, "This API endpoint does not exist.");
});

// The built React app. In development, Vite serves it instead.
if (fs.existsSync(config.clientBuildFolder)) {
  // Vite puts a hash of each file's content in its name in assets/. A changed file gets a new
  // name, so the browser can keep a file for a year and never ask again.
  app.use(
    "/assets",
    express.static(path.join(config.clientBuildFolder, "assets"), {
      maxAge: "1y",
      immutable: true,
    }),
  );
  app.use(express.static(config.clientBuildFolder, { index: false }));

  // React shows the page. Express also matches a page with a trailing slash, as React Router does.
  app.get(clientPages, (req, res) => {
    sendIndexPage(res, 200);
  });
  // Any other page does not exist: React shows its not-found page, with status 404.
  // A missing file gets a plain 404, not the page.
  app.get("/{*path}", (req, res, next) => {
    if (!isPageRoute(req)) {
      return next();
    }
    sendIndexPage(res, 404);
  });
}

app.use(handleErrors);

export default app;
