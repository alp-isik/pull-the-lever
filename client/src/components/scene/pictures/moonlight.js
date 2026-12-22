// At night the sprites and the tracks get darker and a little calmer, but keep their hue, as if the
// light is off: an SVG feColorMatrix (PaintedScene.jsx). Each row makes one color (red, green, blue,
// alpha) from r, g, b, a and a constant. The rows have the same sum, so white turns gray without a tint.
export const MOONLIGHT_MATRIX = [
  [0.66, 0.03, 0.03, 0, 0],
  [0.03, 0.66, 0.03, 0, 0],
  [0.03, 0.03, 0.66, 0, 0],
  [0, 0, 0, 1, 0],
];
