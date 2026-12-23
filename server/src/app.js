// The Express app: what runs on every request, the routes of the API, and the built client. The tests load
// it without a port (server.js opens one).
import zlib from "node:zlib";
import express from "express";
import compression from "compression";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { getAllowedScripts, serveClientFiles } from "./clientFiles.js";
import config from "./config.js";
import { handleErrors, httpError } from "./errors.js";
import { apiLimit } from "./middleware/rateLimits.js";
import adminRouter from "./routes/admin.js";
import dilemmasRouter from "./routes/dilemmas.js";
import playersRouter from "./routes/players.js";
import reportsRouter from "./routes/reports.js";
import suggestionsRouter from "./routes/suggestions.js";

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
      directives: {
        scriptSrc: getAllowedScripts(),
        upgradeInsecureRequests: config.isProduction ? [] : null,
      },
    },
  }),
);
// At quality 5, one above the default of the package, Brotli makes the script 6% smaller for 2 ms of
// work. The next steps save much less.
app.use(compression({ brotli: { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } } }));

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
// After the limit, so a request with a body that the server can not read counts too.
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());
app.use("/api/dilemmas", dilemmasRouter);
app.use("/api/players", playersRouter);
app.use("/api/suggestions", suggestionsRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/admin", adminRouter);
app.use("/api", () => {
  throw httpError(404, "This API endpoint does not exist.");
});

serveClientFiles(app);
app.use(handleErrors);

export default app;
