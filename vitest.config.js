import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["client/test/*.test.js", "server/test/*.test.js"],
    // The server tests use a fresh database in memory and fixed settings, never your .env.
    env: {
      DATABASE_FILE: ":memory:",
      ADMIN_PASSWORD: "test-admin-password",
      // As long as the start-up check in server/src/config.js asks for: 32 characters.
      JWT_SECRET: "test-jwt-secret-of-32-characters",
    },
  },
});
