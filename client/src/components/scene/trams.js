// Which tram drives in a game. Each new game gets a random one, not the one of the game before, and
// keeps it for all its questions. After a derail another one takes over. The browser saves the tram,
// so a reload does not change it, and the front page shows the tram of the game.
// Plain JavaScript without React, so the server tests can run it.

// The cities the trams come from: the folders in assets/scene/tram/. Their colors are in
// scripts/palette.js.
export const TRAMS = ["istanbul", "oslo", "lisbon", "melbourne"];

// To get a fixed tram, as in the browser tests, save its city under this key.
const STORAGE_KEY = "tram";

let currentTram = null;

function readSavedTram() {
  // localStorage can throw, for example when the browser blocks site data.
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveTram(tram) {
  // Without site data, the tram stays only until the page reloads.
  try {
    localStorage.setItem(STORAGE_KEY, tram);
  } catch {
    // Nothing to do.
  }
}

// The tram of the game now.
export function getTram() {
  if (currentTram !== null) {
    return currentTram;
  }
  const savedTram = readSavedTram();
  if (TRAMS.includes(savedTram)) {
    currentTram = savedTram;
    return currentTram;
  }
  return changeTram();
}

// Picks another tram: after a derail, and for the next game. Returns it.
export function changeTram() {
  const others = TRAMS.filter((tram) => tram !== currentTram);
  currentTram = others[Math.floor(Math.random() * others.length)];
  saveTram(currentTram);
  return currentTram;
}
