// At night the sprites and the tracks get darker and a little calmer, but keep their hue, as if the
// light is off: an SVG feColorMatrix (PaintedScene.jsx). Each row makes one color (red, green, blue,
// alpha) from r, g, b, a and a constant.
export const MOONLIGHT_MATRIX = [
  [0.57, 0.07, 0.02, 0, 0],
  [0.06, 0.54, 0.04, 0, 0],
  [0.05, 0.09, 0.52, 0, 0.01],
  [0, 0, 0, 1, 0],
];
