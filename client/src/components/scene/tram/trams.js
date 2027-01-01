// Which tram drives in a game. Each new game gets a random one, not the one of the game before, and
// keeps it for all its questions. After a derail another one takes over. The browser saves the tram,
// so a reload does not change it, and the front page shows the tram of the game. There, and on every
// question before the vote, the button in the header brings the next city of the list (TramButton.jsx).
import { readSaved, save } from "../../../browser/storage.js";

// The cities the trams come from, and the countryside: the folders in assets/scene/tram/.
// The countryside has no city: it drives through an old town.
export const TRAMS = ["istanbul", "oslo", "lisbon", "melbourne", "countryside"];

// The place behind each tram, as the player reads it: over the question. The old town is no real one, so it has no
// country.
export const PLACES = {
  istanbul: { name: "Istanbul", country: "Turkey" },
  oslo: { name: "Oslo", country: "Norway" },
  lisbon: { name: "Lisbon", country: "Portugal" },
  melbourne: { name: "Melbourne", country: "Australia" },
  countryside: { name: "Old town", country: null },
};

// To get a fixed tram, as in the browser tests, save its city under this key.
const STORAGE_KEY = "tram";

// null until the page asks for it. It also keeps the tram when the browser can save nothing.
let currentTram = null;

// The tram of the game now.
export function getTram() {
  if (currentTram !== null) {
    return currentTram;
  }
  const savedTram = readSaved(STORAGE_KEY);
  if (TRAMS.includes(savedTram)) {
    currentTram = savedTram;
    return currentTram;
  }
  return changeTram();
}

// Picks another tram: after a derail, and for the next game. Returns it.
export function changeTram() {
  const others = TRAMS.filter((tram) => tram !== currentTram);
  return keepTram(others[Math.floor(Math.random() * others.length)]);
}

// The city after this one in the list, and the first one again after the last.
export function getNextTram(tram) {
  return TRAMS[(TRAMS.indexOf(tram) + 1) % TRAMS.length];
}

// Makes this one the tram of the game: the next city, or the one that crashed, when the player runs the question back.
// Returns it.
export function keepTram(tram) {
  currentTram = tram;
  save(STORAGE_KEY, currentTram);
  return currentTram;
}
