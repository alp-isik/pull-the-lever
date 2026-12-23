// The sheets with the land and the borders (backdrops/). The toys on it: backdrops/cities.js and country.js.

// A box on a sheet, in its pixels.
export function getBox(left, top, right, bottom) {
  return { left, top, right, bottom };
}

// What lies behind the tracks: 3 panorama tiles for each place, which join into one loop. Every place stands on the
// same painted land without anything on it. Only the land above the tracks is used: the scene draws its own ground,
// tracks and sky. clouds: boxes around the two clouds of the painting, in sheet pixels. They go.
export const EMPTY_LAND = {
  sheet: "cities/land",
  clouds: [getBox(490, 0, 655, 97), getBox(1435, 0, 1610, 121)],
};

// The outer edges of a tile come from the sheet with its number here, so any two tiles join: all of it up to the
// first column from the edge (sheet pixels), and then it blends into the empty land up to the second.
export const EDGE_SHEETS = [
  "round11/panorama-day-tile-1",
  "round11/panorama-day-tile-2",
  "round11/panorama-day-tile-3",
];
export const BACKDROP_EDGE = [30, 80];

// The borders between a backdrop and the grass band (cut-borders.js): strips painted on green, each
// repeated a whole number of times across a tile, so it runs on over every join. rows: the sheet rows of
// the strip. start: the sheet x where a period starts. period: how many sheet pixels later the strip looks
// like its start again. A period starts on a post or a bollard, or between two blocks, where possible: a
// tile that is mirrored (Backdrop.jsx) then meets the next one there with no seam. Two periods meet in a
// seam that follows the path where they agree best, over BORDER_SEAM pixels. height: in scene units.
export const BORDER_STRIPS = {
  "istanbul-quay": {
    sheet: "round19/istanbul-borders",
    rows: [103, 299],
    start: 358,
    period: 1058,
    height: 34,
  },
  "lisbon-quay": {
    sheet: "round19/lisbon-borders",
    rows: [359, 534],
    start: 242,
    period: 1289,
    height: 30,
  },
  "melbourne-quay": {
    sheet: "round19/melbourne-borders",
    rows: [86, 274],
    start: 443,
    period: 900,
    height: 34,
  },
  "oslo-quay": {
    sheet: "round19/oslo-borders",
    rows: [25, 173],
    start: 12,
    period: 1387,
    height: 27,
  },
  "dry-stone-wall": {
    sheet: "round19/countryside-borders",
    rows: [106, 249],
    start: 12,
    period: 948,
    height: 22,
  },
};
export const BORDER_SEAM = 48;
// The stone pillar on the join of two tiles whose borders differ, after a derail: box in sheet pixels,
// height in scene units, a little higher than the highest border.
export const BORDER_PILLAR = {
  sheet: "round19/border-pillars",
  box: getBox(234, 358, 383, 712),
  height: 40,
};
// The border is near the grass band, so it is sharper than the far land. With so many pixels a
// low quality looks the same.
export const BORDER_PX_PER_UNIT = 2;
export const BORDER_QUALITY = 0.6;
