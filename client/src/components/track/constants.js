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
