import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.jsx";
// The font files come with the app, not from Google Fonts. "opsz" has the weight and the optical
// size axes: big headings get the tighter letter shapes made for big text.
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "./styles/index.css";
import { ignoreHeldEnter } from "./browser/ignoreHeldEnter.js";
import { stopSecondTap } from "./browser/secondTap.js";
import { sinkOnEnter } from "./browser/sinkOnEnter.js";
import { watchPictures } from "./components/scene/pictures/missingPictures.js";
import { startSounds } from "./sounds.js";

watchPictures();
sinkOnEnter();
ignoreHeldEnter();
stopSecondTap();
startSounds();

const root = document.getElementById("root");
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);
// The front page is there already, drawn at the build (vite-plugins/front-page.js): the app takes it over.
if (root.hasChildNodes()) {
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}
