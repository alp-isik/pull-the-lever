import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Every image stays its own file, also a small one, so browsers cache it and the script stays
  // small. By default Vite puts files under 4 KB into the script.
  build: { assetsInlineLimit: 0 },
  server: {
    // In development, send API calls to the Express server.
    proxy: { "/api": "http://localhost:3000" },
  },
});
