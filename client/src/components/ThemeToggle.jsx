import { useState } from "react";
import { themeSlide } from "./styles.js";

// public/theme.js sets the start mode on <html data-theme="..."> before the page draws.
// This button switches it and saves the choice under the same "theme" key. It is a wooden slide: the
// painted sun lies on the left by day, the moon on the right at night.

function saveTheme(theme) {
  // localStorage can throw, for example when the browser blocks site data.
  // Then the mode still changes, but only until the page reloads.
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Nothing to do.
  }
}

// The browser's own bars take the color of the page (public/theme.js sets it at the start).
function matchBrowserBars() {
  const pageColor = getComputedStyle(document.documentElement).backgroundColor;
  document.querySelector('meta[name="theme-color"]').content = pageColor;
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || "light");
  // The knob rolls only after a click, not when a page opens.
  const [isSwitched, setIsSwitched] = useState(false);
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
    matchBrowserBars();
    saveTheme(nextTheme);
    setTheme(nextTheme);
    setIsSwitched(true);
  }

  return (
    <button
      type="button"
      className={themeSlide}
      onClick={switchTheme}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
    >
      <span className="toy-slide-wood">
        {/* key: a new element for each mode, so the roll starts again. */}
        <span key={theme} className={`toy-slide-knob ${isSwitched ? "toy-slide-rolls" : ""}`} />
      </span>
    </button>
  );
}
