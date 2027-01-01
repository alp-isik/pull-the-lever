// Set the color mode before the page draws, so it does not flash the wrong colors.
// The player's saved choice wins. Without one, follow the system setting.
// This is a file, because the server's Content Security Policy blocks a script inside a page. Only the
// front page has it inside, and the server allows this one by its hash (server/src/clientFiles.js).
// ThemeToggle.jsx saves the choice under the same "theme" key.

function readSavedTheme() {
  // localStorage can throw, for example when the browser blocks site data.
  try {
    return localStorage.getItem("theme");
  } catch {
    return null;
  }
}

function prefersDarkMode() {
  if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return true;
  }
  return false;
}

function findStartTheme() {
  const savedTheme = readSavedTheme();
  if (savedTheme === "light" || savedTheme === "dark") {
    return savedTheme;
  }
  if (prefersDarkMode()) {
    return "dark";
  }
  return "light";
}

const root = document.documentElement;
root.dataset.theme = findStartTheme();
// The mode of the pictures (src/browser/mode.js).
root.dataset.pictures = root.dataset.theme === "dark" ? "night" : "day";
document.querySelector('meta[name="color-scheme"]').content = root.dataset.theme;
// The page color of this mode, from the styles in index.html.
document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).backgroundColor;
