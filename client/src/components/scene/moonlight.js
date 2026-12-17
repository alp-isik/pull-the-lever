// At night the sprites get darker and bluer, like the night panorama: an SVG feColorMatrix
// (PaintedScene.jsx). scripts/cut-sprites.js paints the rails of the night tiles with the same
// numbers. Each row makes one color (red, green, blue, alpha) from r, g, b, a and a constant.
export const MOONLIGHT_MATRIX = [
  [0.46, 0.08, 0.02, 0, 0],
  [0.05, 0.48, 0.06, 0, 0],
  [0.05, 0.1, 0.6, 0, 0.02],
  [0, 0, 0, 1, 0],
];
