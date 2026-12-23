// What a problem report adds to the player's text, to help find the problem.
import { getBrowserName } from "./browserName.js";
import { readLastDilemma } from "./lastDilemma.js";

const PAGE_FACTS = { home: "From the front page", results: "From the end of the game" };
const THEME_FACTS = { light: "Day mode", dark: "Night mode" };

// page: where the player came from, "home" or "results". undefined when they opened the report
// page by its address.
export function collectReportFacts(page) {
  const dilemma = readLastDilemma();
  return {
    page,
    dilemmaId: dilemma?.id,
    dilemmaNumber: dilemma?.number,
    windowSize: `${window.innerWidth} x ${window.innerHeight}`,
    browser: getBrowserName(navigator.userAgent),
    theme: document.documentElement.dataset.theme,
  };
}

// The facts as short texts. The report page and the admin page both use this, so the admin sees
// what the player saw. A fact that is missing is left out.
export function describeReportFacts({ page, dilemmaNumber, windowSize, browser, theme }) {
  return [
    PAGE_FACTS[page],
    dilemmaNumber && `Last dilemma: ${dilemmaNumber}`,
    windowSize && `Window: ${windowSize}`,
    browser,
    THEME_FACTS[theme],
  ].filter(Boolean);
}
