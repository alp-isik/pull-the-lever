// Small things that the browser keeps for the player. A browser can block this, and then every read
// and write throws an error. So here a read gives null and a write does nothing, and the game goes on
// without the saved value.
// public/theme.js reads the saved theme by itself, because it runs before the app loads.

// A saved text, also after a reload or on another day. null when there is none.
export function readSaved(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Nothing to do.
  }
}

export function forget(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to do.
  }
}

// The same for any value, such as an object, kept only until the player closes the tab.
export function readSavedForTab(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

export function saveForTab(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do.
  }
}
