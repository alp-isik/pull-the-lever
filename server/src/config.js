import path from "node:path";

// How many proxies sit in front of the server. 0 means none.
// Stop at start-up on a value such as "true", so a typo does not turn the setting off without a warning.
function readTrustProxyHops() {
  const value = process.env.TRUST_PROXY;
  if (value === undefined || value === "") {
    return 0;
  }

  const hops = Number(value);
  if (!Number.isInteger(hops) || hops < 0) {
    throw new Error(`TRUST_PROXY must be a whole number, for example 0 or 1. It is "${value}".`);
  }
  return hops;
}

// Read every setting from the environment in one place.
const config = {
  port: Number(process.env.PORT) || 3000,
  databaseFile: process.env.DATABASE_FILE || "data/game.db",
  adminPassword: process.env.ADMIN_PASSWORD,
  jwtSecret: process.env.JWT_SECRET,
  isProduction: process.env.NODE_ENV === "production",
  trustProxyHops: readTrustProxyHops(),
  // The built React app. Tests set CLIENT_BUILD_FOLDER to a folder of test files.
  clientBuildFolder:
    process.env.CLIENT_BUILD_FOLDER ||
    path.resolve(import.meta.dirname, "..", "..", "client", "dist"),
};

// A short secret can be guessed. .env.example lists the same minimums.
const requiredSettings = [
  { name: "ADMIN_PASSWORD", minLength: 12 },
  { name: "JWT_SECRET", minLength: 32 },
];

// Stop the server at start-up if a required setting is missing or too short.
export function checkRequiredSettings() {
  const missingSettings = requiredSettings
    .filter((setting) => !process.env[setting.name])
    .map((setting) => setting.name);
  if (missingSettings.length > 0) {
    throw new Error(
      `Missing settings: ${missingSettings.join(", ")}. Copy .env.example to .env and fill them in.`,
    );
  }

  for (const setting of requiredSettings) {
    if (process.env[setting.name].length < setting.minLength) {
      throw new Error(
        `${setting.name} is too short. Use at least ${setting.minLength} characters in .env.`,
      );
    }
  }

  // Without it, every player has the address of the hosting proxy, and all of them share one limit.
  if (process.env.NODE_ENV === "production" && !process.env.TRUST_PROXY) {
    throw new Error(
      "Missing setting: TRUST_PROXY. Set it to the number of proxies in front of the server, " +
        "or to 0 when there is none. See docs/setup.md.",
    );
  }
}

export default config;
