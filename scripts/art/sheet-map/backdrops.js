// The sheets with the hills and the borders (backdrops/). The toys of a city: backdrops/cities.js.

// A box on a sheet, in its pixels.
export function getBox(left, top, right, bottom) {
  return { left, top, right, bottom };
}

// The backdrops: what lies behind the tracks, as 3 panorama tiles that join into one loop. "hills" is for
// every tram without a city of its own here. Another name is a city of trams.js, and its tram drives in
// front of it. Only the land above the tracks is used: the scene draws its own ground and tracks. The
// night is the same tile with the light off, and the light stays on in the windows of the houses.
// The outer edges of a city's tiles come from the hills (BACKDROP_EDGE), so any two tiles join.
// clouds, windows: boxes around them, in sheet pixels. A tile has 2 clouds, each alone in the sky.
// skyHoles: places where the sky shows through a thing, such as the sails of the mill.
export const HILLS = [
  {
    sheet: "round11/panorama-day-tile-1",
    clouds: [getBox(590, 0, 790, 100), getBox(1595, 0, 1810, 105)],
    windows: [getBox(1255, 130, 1380, 185)],
    skyHoles: [],
  },
  {
    sheet: "round11/panorama-day-tile-2",
    clouds: [getBox(490, 0, 655, 98), getBox(1435, 12, 1610, 121)],
    windows: [getBox(744, 148, 796, 184)],
    skyHoles: [getBox(675, 10, 865, 147), getBox(675, 147, 742, 190), getBox(798, 147, 865, 190)],
  },
  {
    sheet: "round11/panorama-day-tile-3",
    clouds: [getBox(455, 0, 630, 90), getBox(1385, 0, 1570, 90)],
    windows: [getBox(620, 125, 785, 175)],
    skyHoles: [],
  },
];

// The outer edges of a city's tile are those of the hills tile with the same number: all of it up to the
// first column from the edge (sheet pixels), and then it blends into the city's own land up to the second.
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
// The border is near the grass band, so it is sharper than the far land.
export const BORDER_PX_PER_UNIT = 2;
export const BORDER_QUALITY = 0.9;
