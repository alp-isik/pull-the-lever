import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import backdropLinks from "./vite-plugins/backdrop-links.js";
import frontPage from "./vite-plugins/front-page.js";
import pageTexts from "./vite-plugins/page-texts.js";

// The scene images and the sounds keep their folders in the build, so "dolls/tied/robber/calm.webp" still
// says whose calm picture it is.
function getAssetFileName({ originalFileNames }) {
  const folder = originalFileNames[0]?.match(/assets\/((scene|sounds)\/.+\/)/)?.[1] ?? "";
  return `assets/${folder}[name]-[hash][extname]`;
}

export default defineConfig({
  plugins: [react(), tailwindcss(), backdropLinks(), pageTexts(), frontPage()],
  // Every image and sound stays its own file, also a small one, so browsers cache it and the script stays
  // small. By default Vite puts files under 4 KB into the script.
  build: {
    assetsInlineLimit: 0,
    rolldownOptions: { output: { assetFileNames: getAssetFileName } },
  },
  server: {
    // In development, send API calls to the Express server.
    proxy: { "/api": "http://localhost:3000" },
  },
});
