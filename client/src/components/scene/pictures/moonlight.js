// At night the sprites and the tracks get darker and a little calmer, but keep their hue, as in the light of the
// moon: an SVG feColorMatrix (PaintedScene.jsx). Each row makes one color (red, green, blue, alpha) from r, g, b, a
// and a constant. The sum of the blue row is a little higher, so white turns into a cool gray.
export const MOONLIGHT_MATRIX = [
  [0.63, 0.04, 0.04, 0, 0],
  [0.03, 0.66, 0.04, 0, 0],
  [0.03, 0.05, 0.69, 0, 0],
  [0, 0, 0, 1, 0],
];
