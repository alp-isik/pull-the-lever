import { useEffect, useEffectEvent, useState } from "react";
import { readSaved, save } from "../../browser/storage.js";
import { themeSlide } from "../../styles/classes.js";
import { checkPictures } from "../scene/pictures/missingPictures.js";

// public/theme.js sets the start mode on <html data-theme="..."> before the page draws.
// This button switches it and saves the choice under the same "theme" key. Until then, the mode
// follows the system setting, also when that changes while the page is open. It is a wooden slide: the
// painted sun lies on the left by day, the moon on the right at night.

// What the player reads and hears.
const MODE_NAMES = { light: "day", dark: "night" };

// The browser's own bars take the color of the page (public/theme.js sets it at the start).
function matchBrowserBars() {
  const pageColor = getComputedStyle(document.documentElement).backgroundColor;
  document.querySelector('meta[name="theme-color"]').content = pageColor;
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || "light");
  // The knob rolls only after a switch, not when a page opens.
  const [isSwitched, setIsSwitched] = useState(false);
  const nextTheme = theme === "dark" ? "light" : "dark";

  function showTheme(newTheme) {
    // "no-transitions" (index.css) turns off every transition while the colors change, so they all
    // flip at once. It goes away two frames later: the first frame draws the new colors without it.
    const root = document.documentElement;
    root.classList.add("no-transitions");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove("no-transitions"));
    });
    root.dataset.theme = newTheme;
    matchBrowserBars();
    // The pictures of the scene follow when they are there.
    checkPictures();
    setTheme(newTheme);
    setIsSwitched(true);
  }

  function switchTheme() {
    save("theme", nextTheme);
    showTheme(nextTheme);
  }

  const followSystem = useEffectEvent((isDark) => {
    if (readSaved("theme") === null) {
      showTheme(isDark ? "dark" : "light");
    }
  });
  useEffect(() => {
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event) => followSystem(event.matches);
    systemDark.addEventListener("change", handleChange);
    return () => systemDark.removeEventListener("change", handleChange);
  }, []);

  return (
    <button
      type="button"
      className={themeSlide}
      onClick={switchTheme}
      aria-label={`Switch to ${MODE_NAMES[nextTheme]} mode`}
    >
      <span className="toy-slide-wood">
        {/* key: a new element for each mode, so the roll starts again. */}
        <span key={theme} className={`toy-slide-knob ${isSwitched ? "toy-slide-rolls" : ""}`} />
      </span>
    </button>
  );
}
