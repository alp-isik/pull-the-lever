// The numbers of the grass: the ground, the shade of the tracks on it, and the blades (paint/).

// The grass of the ground (ground.js), a summer meadow: three pictures on top of each other. Their sizes are
// GROUND_SIZES in geometry.js.
// sheets: the painted sheets, each at its own scale. lawn: even blades. fine: finer blades of mixed lengths.
//   waves: sun and shade in broad waves.
// farScale: how big the grass of the far land is, next to the ground.
// blades: the grass itself.
//   layers: the sheets that are in it. share: how much the blades of a sheet stand out. scale: the sheet pixels
//   in a unit. blend: the sheet pixels where the two ends of the piece run into each other. flatten: light and
//   dark areas wider than about this many units go, so no blotches show.
//   ownColor: how much of its own color a blade keeps. warm: how much redder, greener and bluer a light tip is.
//   single: slim blades that stand out, a few sorts: how many, their sizes, how far they lean in degrees, how
//   solid they are, and their colors. shade, rootFade: see paintBlade in sheet-tools.js.
//   night: how much more a light tip and a dark gap stand out with the light off.
//   darkestBlade: how light the darkest blade is, next to the average.
// waves: piece: the part of the sheet, in its pixels. soft: how far the painted blades in it blur, across and
//   down. rags: a blade lighter than from gets the sun of up to most units lower, for ragged edges. day, night:
//   the color of the shade and of the sun, times the color of the grass.
// light: the soft light over the stage. shade: its darkest color, times the grass. areas: how big its areas
//   are, and how much they count.
// pxPerUnit: the pixels in a unit, less for what is soft. quality: of the WebP.
export const GROUND = {
  sheets: { lawn: "round32/a-lawn", fine: "round32/b-static", waves: "round32/c-meadow-2" },
  farScale: 0.5,
  blades: {
    layers: [
      { sheet: "lawn", share: 0.34, scale: 1.5, blend: 90, flatten: 26 },
      { sheet: "fine", share: 0.28, scale: 1.88, blend: 80, flatten: 30 },
    ],
    ownColor: 0.8,
    warm: [0.12, 0, -0.05],
    seed: 7,
    single: [
      {
        count: 300,
        length: [12, 30],
        width: [1.8, 3],
        lean: 26,
        alpha: 0.6,
        colors: [
          [176, 206, 96],
          [164, 198, 84],
          [186, 208, 116],
          [186, 192, 112],
        ],
      },
      {
        count: 220,
        length: [12, 28],
        width: [1.8, 3],
        lean: 26,
        alpha: 0.6,
        colors: [
          [84, 126, 46],
          [96, 140, 52],
        ],
      },
    ],
    shade: [0.86, 1.06],
    rootFade: 0.4,
    night: { tips: 2.4, gaps: 1.5 },
    darkestBlade: 0.84,
    quality: 0.5,
  },
  waves: {
    piece: { width: 1990, height: 600, blend: 124 },
    soft: [6, 4],
    rags: { from: 0.93, gain: 90, most: 22 },
    day: { shade: [0.64, 0.8, 0.72], sun: [1.17, 1.1, 1] },
    night: { shade: [0.7, 0.8, 0.76], sun: [1.02, 1.08, 1] },
    pxPerUnit: 0.5,
    quality: 0.5,
  },
  light: {
    shade: [0.84, 0.9, 0.88],
    areas: [
      { across: 550, down: 105, weight: 1 },
      { across: 244, down: 52, weight: 0.35 },
      { across: 917, down: 140, weight: 0.45 },
    ],
    seed: 21,
    pxPerUnit: 0.1,
    quality: 0.9,
  },
};

// The soft shade on the grass around the gravel of the tracks (paint/track-shades.js): how far it reaches in units, how
// solid it is, its color (darker than the grass at night, as it is the same picture by day and by night), over
// how many units it ends at the edge of its picture, and the pixels in a unit.
export const TRACK_SHADE = {
  reach: 13,
  strength: 0.44,
  color: [14, 34, 6],
  fade: 13,
  pxPerUnit: 0.15,
  quality: 0.6,
};

// The grass blades in front of the bottom edge of what lies on the grass (grass-blades.js), in units.
// height: the longest blade above the base line. width: from the thinnest blade to the widest. lean: how far a
// blade can lean, in degrees. shade, rootFade: see paintBlade in sheet-tools.js. density: blades for each unit
// along the base line. alphaSteps: how many steps of see-through. quality: of the WebP; each blade is a few
// pixels, so a low one looks the same.
// A strip (GRASS_STRIPS): the roots lie from 1 unit to rootBand in front of the base line, so the blades
// are whole where they cross it and hide the bottom edge. margin: the room at each end for a blade that
// leans out. endShare: the share at each end where the blades get fewer and shorter.
// trackEdges: at each kind of gravel edge, the share of the density, how far the roots are from the edge
// (out into the grass is more than 0), and the lengths as a share of height. creep: the short blades in
// the gravel at the near edge and the sides.
// clumps: the grass along an edge grows in clumps. waves: [length in units, weight] of the soft waves that
// make them. thin, thick: the density in a thin spot and in a clump, as a share of density. shortest:
// the length of the blades in a thin spot, as a share of those in a clump.
export const GRASS_BLADES = {
  height: 21,
  width: [1.7, 3.2],
  lean: 34,
  shade: [0.84, 1.26],
  rootFade: 0.35,
  density: 1.5,
  alphaSteps: 3,
  quality: 0.5,
  rootBand: 8,
  margin: 6,
  endShare: 0.22,
  trackEdges: {
    near: { share: 0.77, out: [-1, 8], lengths: [0.4, 1] },
    side: { share: 0.55, out: [0, 8], lengths: [0.3, 0.75] },
    far: { share: 0.2, out: [-2, -0.5], lengths: [0.2, 0.45] },
    creep: { share: 0.3, out: [-7, -1], lengths: [0.15, 0.4] },
  },
  clumps: {
    waves: [
      [150, 1],
      [60, 0.8],
      [24, 0.5],
    ],
    thin: 0.3,
    thick: 1.8,
    shortest: 0.4,
  },
};

// The strips of blades for the things on the grass: a few of each width in units, so two of them side by
// side do not look copied. GrassFringe.jsx picks the nearest width and stretches it to the thing.
export const GRASS_STRIPS = [
  { size: "medium", width: 130 },
  { size: "large", width: 260 },
].flatMap(({ size, width }) =>
  [1, 2, 3].map((number) => ({ name: `${size}-${number}`, width, seed: width * 10 + number })),
);
