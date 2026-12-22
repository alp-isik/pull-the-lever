// Small questions about the ground of the countryside: which hill a spot is on, and if it is on a field, in the
// water or on a path. For the layout and for its check (country-layout.js, country-mistakes.js).

// The row where a hill starts at x: the front hills, or the hills behind them.
export function getLine(ground, x, isFront) {
  return isFront ? ground.getRidge(x) : ground.getSkyline(x);
}

export function isOnFront(ground, x, row) {
  return row >= ground.getRidge(x);
}

// Where a path starts: the foot of the door of a house, as [x, row].
export function getDoor({ left, right, base, flip, fact }) {
  const share = flip ? 1 - fact.door : fact.door;
  return [left + (right - left) * share, base];
}

// The line that a field lies along at x, instead of the line where its hill starts: it goes up and down only half
// as much, or a field on a steep place looks like a rug that slides off.
const FIELD_FOLLOWS = 0.5;
export function getFieldLine(ground, { far, near, isFront }, x) {
  const middle = getLine(ground, (far[0] + far[1] + near[0] + near[1]) / 4, isFront);
  return middle + (getLine(ground, x, isFront) - middle) * FIELD_FOLLOWS;
}

// Where a spot is on a field: across its rows and along them, from its far edge, each from 0 to 1. null when it
// is beside the field.
export function getSpotOnField(ground, field, x, row) {
  const { far, near } = field;
  const depth = row - getFieldLine(ground, field, x);
  const along = (depth - far[2]) / (near[2] - far[2]);
  if (along < 0 || along > 1) return null;
  const left = far[0] + (near[0] - far[0]) * along;
  const right = far[1] + (near[1] - far[1]) * along;
  const across = (x - left) / (right - left);
  if (across < 0 || across > 1) return null;
  return { across, along };
}

export function isInWater({ left, right, top, base }, x, row) {
  // The upper part of the picture of a pond is reeds.
  const waterTop = top + (base - top) * 0.36;
  const across = (x - (left + right) / 2) / ((right - left) / 2);
  const down = (row - (waterTop + base) / 2) / ((base - waterTop) / 2);
  return across * across + down * down < 1;
}

// How far a spot is from the middle line of a path. Up and down counts more: the path lies flat (flatness).
export function getDistanceToPath({ points }, x, row, flatness) {
  let nearest = Infinity;
  for (let index = 1; index < points.length; index++) {
    const [x0, y0] = points[index - 1];
    const [x1, y1] = points[index];
    const [dx, dy] = [x1 - x0, (y1 - y0) / flatness];
    const [px, py] = [x - x0, (row - y0) / flatness];
    const share = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(px - dx * share, py - dy * share));
  }
  return nearest;
}
