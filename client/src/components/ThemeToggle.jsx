import { useState } from "react";
import { MoonIcon, SunIcon } from "./icons.jsx";
import { iconButton } from "./styles.js";

// public/theme.js sets the start mode on <html data-theme="..."> before the page draws.
// This button switches it and saves the choice under the same "theme" key.

function saveTheme(theme) {
  // localStorage can throw, for example when the browser blocks site data.
  // Then the mode still changes, but only until the page reloads.
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Nothing to do.
  }
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || "light");
  const nextTheme = theme === "dark" ? "light" : "dark";

  function switchTheme() {
    // "no-transitions" (index.css) turns off every transition while the colors change, so they all
    // flip at once. It goes away two frames later: the first frame draws the new colors without it.
    const root = document.documentElement;
    root.classList.add("no-transitions");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove("no-transitions"));
    });
    root.dataset.theme = nextTheme;
    saveTheme(nextTheme);
    setTheme(nextTheme);
  }

  return (
    <button
      type="button"
      className={iconButton}
      onClick={switchTheme}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
    >
      {/* Show the mode the button switches to. */}
      {nextTheme === "dark" ? <MoonIcon /> : <SunIcon />}
    </button>
  );
}
