// Draws the front page as HTML, at the build (vite-plugins/front-page.js): its texts, links and empty places
// for the parts that need the browser (useIsAppRunning.js).
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";
import { pagePaths } from "../../shared/pagePaths.js";
import { AppRoutes } from "./App.jsx";

export function drawFrontPage() {
  return renderToString(
    <StrictMode>
      <StaticRouter location={pagePaths.home}>
        <AppRoutes />
      </StaticRouter>
    </StrictMode>,
  );
}
