// Numbers and styles that more than one part of the track drawing uses.

// The switch is at x = 170. The bottom track's curve goes from there down to x = 270, y = 150.
// CURVE_POINTS are its four Bézier points: start, two control points, end.
export const CURVE_POINTS = [
  { x: 170, y: 50 },
  { x: 215, y: 50 },
  { x: 225, y: 150 },
  { x: 270, y: 150 },
];
// The curve as a path command: "C" and the last three points.
export const CURVE = `C${CURVE_POINTS.slice(1)
  .map((point) => `${point.x} ${point.y}`)
  .join(" ")}`;
// The first part of a curve, up to share (0 to 1) of the way, as its four Bézier points.
// This is de Casteljau's method: take the point that is share of the way along each line between
// the control points, then along the lines between those points, and so on, down to one point.
export function getCurveStart(points, share) {
  const between = (a, b) => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });
  const [p0, p1, p2, p3] = points;
  const p01 = between(p0, p1);
  const p12 = between(p1, p2);
  const p23 = between(p2, p3);
  const p012 = between(p01, p12);
  const p123 = between(p12, p23);
  return [p0, p01, p012, between(p012, p123)];
}

// The wooden sleepers are a dashed line: each dash is one sleeper across the track.
export const SLEEPER_DASHES = { strokeDasharray: "4 9", strokeLinecap: "butt" };

// The trolley waits at x = 90, with its wagon behind it, well before the switch.
// The train drives on past the people and off the right edge.
export const START_X = 90;
export const ROUTE_END_X = 580;
// The first person on each track stands here. The others stand to the right of them.
export const FIRST_PERSON_X = 380;

// The people use fixed colors (--color-figure-*), so they look the same in light and dark mode.
export const LIMB = { stroke: "var(--color-figure-line)", strokeLinecap: "round" };
export const SKIN = { fill: "var(--color-figure-fill)", stroke: "var(--color-figure-line)" };
