// Asks for what the Play page needs first while the app itself still loads: the list of dilemmas, and
// the backdrop of the first scene with its border: the city of the tram, or the hills. The app takes the
// list in src/api.js, and finds the pictures in the browser's cache. It is the only call to the API
// outside src/api.js. This is a file for the same reason as theme.js, and it runs after it, because the
// night has its own pictures.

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

// The tram of the game, as in src/components/scene/tram/trams.js. A player without one gets a random one here,
// and the app takes it over.
function getTram(trams) {
  const randomTram = trams[Math.floor(Math.random() * trams.length)];
  try {
    const savedTram = localStorage.getItem("tram");
    if (trams.includes(savedTram)) {
      return savedTram;
    }
    localStorage.setItem("tram", randomTram);
  } catch {
    // The browser blocks the storage: then the app picks its own tram.
  }
  return randomTram;
}

// The first tile and its border. vite-plugins/backdrop-links.js puts the addresses in the page.
function loadFirstBackdrop() {
  const { theme } = document.documentElement.dataset;
  const links = [...document.querySelectorAll(`link[rel="backdrop"][data-theme="${theme}"]`)];
  const tram = getTram([...new Set(links.map((link) => link.dataset.tram))]);
  for (const link of links.filter((link) => link.dataset.tram === tram)) {
    const picture = new Image();
    picture.fetchPriority = "high";
    picture.src = link.href;
  }
}

// The same path as in shared/pagePaths.js, which only the app can import.
if (/^\/play\/?$/i.test(window.location.pathname)) {
  globalThis.earlyDilemmas = askForDilemmas();
  loadFirstBackdrop();
}
