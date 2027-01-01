// Draws the front page as HTML, at the build (front-page-plugin.js): its texts, links and empty places
// for the parts that need the browser (useIsAppRunning.js).
import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";
import { AppRoutes } from "./App.jsx";
import { pagePaths } from "../../shared/pagePaths.js";

export function drawFrontPage() {
  return renderToString(
    <StrictMode>
      <StaticRouter location={pagePaths.home}>
        <AppRoutes />
      </StaticRouter>
    </StrictMode>,
  );
}
