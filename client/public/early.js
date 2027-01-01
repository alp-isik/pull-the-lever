// Asks for what the Play page needs first while the app itself still loads: the list of dilemmas, and
// the hills of the first scene. The app takes the list in src/api.js, and finds the hills in the
// browser's cache. It is the only call to the API outside src/api.js. This is a file for the same reason
// as theme.js, and it runs after it, because the night has its own hills.

const EARLY_LIMIT_MS = 10000;

// null when it fails: then the app asks again, and that answer or error counts.
async function askForDilemmas() {
  try {
    const response = await fetch("/api/dilemmas", { signal: AbortSignal.timeout(EARLY_LIMIT_MS) });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

// The build gives the pictures other names, so index.html has their addresses.
function loadFirstHills() {
  const { theme } = document.documentElement.dataset;
  const picture = new Image();
  picture.fetchPriority = "high";
  picture.src = document.querySelector(`link[rel="hills"][data-theme="${theme}"]`).href;
}

// The same path as in shared/pagePaths.js, which only the app can import.
if (/^\/play\/?$/i.test(window.location.pathname)) {
  globalThis.earlyDilemmas = askForDilemmas();
  loadFirstHills();
}
