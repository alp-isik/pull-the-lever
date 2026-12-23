import path from "node:path";

// A setting that is a number, or fallback when it is empty.
// Stop at start-up on a value such as "true", so a typo does not turn the setting off without a warning.
function readWholeNumber(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === "") {
    return fallback;
  }

  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new Error(`${name} must be a whole number, for example ${fallback}. It is "${value}".`);
  }
  return number;
}

// No other file of the server reads the environment.
const config = {
  port: readWholeNumber("PORT", 3000),
  databaseFile: process.env.DATABASE_FILE || "data/game.db",
  adminPassword: process.env.ADMIN_PASSWORD,
  jwtSecret: process.env.JWT_SECRET,
  isProduction: process.env.NODE_ENV === "production",
  // How many proxies sit in front of the server. 0 means none.
  trustProxyHops: readWholeNumber("TRUST_PROXY", 0),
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
