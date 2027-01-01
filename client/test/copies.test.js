// CSS cannot read the numbers of geometry.js, and a picture cannot read the colors of index.css. So a few files
// copy them, and here each copy is compared with its source.
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { LATE_MS } from "../src/browser/useLateText.js";
import { GRASS_HAZE, SKY_COLORS } from "../src/components/photo/photoDrawing.js";
import { COLORS } from "../src/components/photo/photoFile.js";
import {
  FAR_LIFT,
  GROUND_SIZES,
  MEADOW_FADE,
  PAINTING_HEIGHT,
  PAINTING_OVERLAP,
  SCENE_HEIGHT,
  STAGE,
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

// From this row of the stage on, the ground is whole: above the rows where the meadow of the far land ends.
const WHOLE_GROUND_ROW = 154;

test("the ground is whole where the far land ends", () => {
  expect(WHOLE_GROUND_ROW).toBeLessThan(MEADOW_FADE[0] - FAR_LIFT);
});

describe("scene.css has the sizes of geometry.js", () => {
  const { light, waves, blades } = GROUND_SIZES;
  test.each([
    [
      "the box around the scene",
      ".scene-box",
      `max-height: calc(${SCENE_HEIGHT + FAR_LIFT} * min(`,
    ],
    ["the lowest place of the stage", ".scene-window", `- ${SCENE_HEIGHT} * var(--unit)`],
    ["the width of the stage", ".scene-stage", `width: ${units(STAGE.width)};`],
    ["the height of the stage", ".scene-stage", `height: ${units(SCENE_HEIGHT)};`],
    ["where the ground is whole", ".scene-near", `#000 ${units(WHOLE_GROUND_ROW)}`],
    ["the band while the ground loads", ".scene-skeleton", `+ ${WHOLE_GROUND_ROW} * var(--unit)`],
    [
      "the pictures of the ground",
      ".scene-ground",
      [
        ...[light, waves].map(({ width, height }) => `${units(width)} ${units(height)}`),
        // The far grass has smaller blades (.scene-far-grass).
        [blades.width, blades.height]
          .map((size) => units(`${size} * var(--blade-size, 1)`))
          .join(" "),
      ].join(", "),
    ],
    [
      "how far the land lies above the ground",
      ".scene-backdrops",
      `inset: ${units(-FAR_LIFT)} 0 ${units(FAR_LIFT)};`,
    ],
    ["the height of a tile", ".scene-tile", `height: ${units(PAINTING_HEIGHT)};`],
    [
      "how far a tile goes under the next one",
      ".scene-tile",
      `width: calc(100% / 3 + ${PAINTING_OVERLAP} * var(--unit));`,
    ],
  ])("%s", (name, selector, value) => {
    expect(getRule(sceneStyles, selector)).toContain(value);
  });

  test("where the meadow of a painting fades out", () => {
    const [from, to] = MEADOW_FADE;
    expect(getRule(sceneStyles, ".scene-land")).toContain(
      `#000 ${units(from)}, transparent ${units(to)}`,
    );
  });

  test("the window that shows a whole round", () => {
    expect(sceneStyles).toContain(
      `--unit: min(100cqw / ${WHOLE_ROUND.width}, var(--land-room) / var(--rows),`,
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
    for (const [key, color] of Object.entries(COLORS)) {
      const name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      expect([key, color]).toEqual([key, getColor(name, "day")]);
    }
  });

  test.each(["day", "night"])(
    "the photo has the sky and the far grass of the scene by %s",
    (mode) => {
      const [top, sky] = SKY_COLORS[mode];
      expect(readText("client/src/styles/sky.css")).toContain(`--sky-${mode}: ${sky};`);
      // The same color, but nothing of it.
      expect(top).toBe(sky.replace(/\/ .*\)/, "/ 0)"));
      const start = mode === "day" ? "" : ':root[data-pictures="night"] ';
      for (const [selector, haze] of [
        [".scene-far-grass", 0.8],
        [".scene-far-grass.is-middle", 0.4],
      ]) {
        const color = `--haze: rgb(${GRASS_HAZE[mode]} / ${haze});`;
        expect(getRule(sceneStyles, start + selector)).toContain(color);
      }
    },
  );

  test("are in the page before its styles load", () => {
    const page = readText("client/index.html");
    const day = getColor("paper", "day");
    expect(getRule(page, "html")).toContain(`background: ${day};`);
    expect(getRule(page, 'html[data-theme="dark"]')).toContain(
      `background: ${getColor("paper", "night")};`,
    );
    expect(page).toContain(`<meta name="theme-color" content="${day}" />`);
  });
});
