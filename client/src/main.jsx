import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
// The font files come with the app, not from Google Fonts. "opsz" has the weight and the optical
// size axes: big headings get the tighter letter shapes made for big text.
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "./index.css";
import { sinkOnEnter } from "./browser/sinkOnEnter.js";
import { startSounds } from "./sounds.js";

sinkOnEnter();
startSounds();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
