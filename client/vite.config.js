import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The scene images keep their folders in the build, so "dolls/robber/calm.webp" still says whose calm
// picture it is.
function getAssetFileName({ originalFileNames }) {
  const sceneFolder = originalFileNames[0]?.match(/assets\/(scene\/.+\/)/)?.[1] ?? "";
  return `assets/${sceneFolder}[name]-[hash][extname]`;
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Every image stays its own file, also a small one, so browsers cache it and the script stays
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
