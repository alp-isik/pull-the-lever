// CSS cannot read the numbers of geometry.js, and a picture cannot read the colors of index.css. So a few files
// copy them, and here each copy is compared with its source.
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { SIGN_COLORS } from "../../scripts/art/palette.js";
import { LATE_MS } from "../src/browser/useIsLate.js";
import { COLORS } from "../src/components/photo/photoFile.js";
import {
  BORDER_ROWS,
  FAR_LIFT,
  GROUND_SIZES,
  HORIZON,
  SCENE_HEIGHT,
  STAGE,
  TILE_WIDTH,
  WHOLE_ROUND,
} from "../src/components/scene/geometry.js";

// The text of a file with one space between its words, so it does not matter where a line ends.
function readText(file) {
  return readFileSync(new URL(`../../${file}`, import.meta.url), "utf8").replace(/\s+/g, " ");
}

const sceneStyles = readText("client/src/styles/scene.css");
const pageStyles = readText("client/src/styles/index.css");

// What the first rule with this selector holds.
function getRule(styles, selector) {
  const start = styles.indexOf(` ${selector} {`);
  return styles.slice(start, styles.indexOf("}", start));
}

const units = (number) => `calc(${number} * var(--unit))`;

describe("scene.css has the sizes of geometry.js", () => {
  const { light, waves, blades } = GROUND_SIZES;
  const [borderTop, borderBottom] = BORDER_ROWS;
  const [fadeStart, fadeEnd] = HORIZON;
  test.each([
    [
      "the box around the scene",
      ".scene-box",
      `max-height: calc(${SCENE_HEIGHT + FAR_LIFT} * min(`,
    ],
    ["the lowest place of the stage", ".scene-window", `- ${SCENE_HEIGHT} * var(--unit)`],
    ["the width of the stage", ".scene-stage", `width: ${units(STAGE.width)};`],
    ["the height of the stage", ".scene-stage", `height: ${units(SCENE_HEIGHT)};`],
    ["where the ground is whole", ".scene-near", `#000 ${units(fadeStart - FAR_LIFT)}`],
    [
      "the band while the ground loads",
      ".scene-skeleton",
      `+ ${fadeStart - FAR_LIFT} * var(--unit)`,
    ],
    [
      "the pictures of the ground",
      ".scene-ground",
      [light, waves, blades]
        .map(({ width, height }) => `${units(width)} ${units(height)}`)
        .join(", "),
    ],
    [
      "how far the land lies above the ground",
      ".scene-backdrops",
      `inset: ${units(-FAR_LIFT)} 0 ${units(FAR_LIFT)};`,
    ],
    ["the height of a tile", ".scene-tile", `height: ${units(borderBottom)};`],
    [
      "the pictures of a tile",
      ".scene-tile",
      // The border goes 2 units under the one of the next tile.
      `background-size: ${units(TILE_WIDTH + 2)} ${units(borderBottom - borderTop)}, 100% ${units(fadeEnd)};`,
    ],
    ["the top of the border", ".scene-tile", `background-position: 0 ${units(borderTop)}, 0 0;`],
  ])("%s", (name, selector, value) => {
    expect(getRule(sceneStyles, selector)).toContain(value);
  });

  test("the window that shows a whole round", () => {
    expect(sceneStyles).toContain(
      `--unit: min(100cqw / ${WHOLE_ROUND.width}, var(--land-room) / 700,`,
    );
  });
});

test("index.css says that something is late when the app does", () => {
  for (const name of ["gone-when-late", "there-when-late"]) {
    expect(getRule(pageStyles, `.${name}`)).toContain(`animation: ${name} 0s ${LATE_MS / 1000}s`);
  }
});

// The value of a color in index.css. name: such as "on-main".
function getColor(name, mode) {
  const rule = getRule(pageStyles, mode === "day" ? "@theme" : ':root[data-theme="dark"]');
  return rule.match(new RegExp(` --color-${name}: ([^;]+);`))[1];
}

describe("the colors of index.css", () => {
  test("are in the shared photo, which always shows the day", () => {
    const { skyTop, sky, ...pageColors } = COLORS;
    for (const [key, color] of Object.entries(pageColors)) {
      const name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      expect([key, color]).toEqual([key, getColor(name, "day")]);
    }
    const skyStyles = readText("client/src/styles/sky.css");
    expect(skyStyles).toContain(`--sky-day: ${sky};`);
    // The same color, but nothing of it.
    expect(skyTop).toBe(sky.replace(/\/ .*\)/, "/ 0)"));
  });

  test.each(["day", "night"])("are on the painted signs of the %s", (mode) => {
    for (const [name, color] of Object.entries(SIGN_COLORS[mode])) {
      expect([name, color]).toEqual([name, getColor(name, mode)]);
    }
  });

  test("are in the page before its styles load, and behind the icon of the app", () => {
    const page = readText("client/index.html");
    const day = getColor("paper", "day");
    expect(getRule(page, "html")).toContain(`background: ${day};`);
    expect(getRule(page, 'html[data-theme="dark"]')).toContain(
      `background: ${getColor("paper", "night")};`,
    );
    expect(page).toContain(`<meta name="theme-color" content="${day}" />`);
    expect(readText("scripts/art/make-app-icon.js")).toContain(`background: "${day}"`);
  });
});
