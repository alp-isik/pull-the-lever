// The shape of the empty hills behind the tram. All tiles come from the same painted land. A tile of the countryside
// moves its columns sideways, up and down, so each one has hills of its own, and a city fills the valleys. The outer
// edges stay as they are painted, so any two tiles join. country-layout.js and city-layout.js ask here where the
// ground is.
import { TILE_WIDTH } from "../../../client/src/components/scene/geometry.js";

// Where the painted land starts, traced on the sheet every 40 pixels, in its pixels: against the sky (the
// skyline), and where the front hills start (the ridge). Between the two lie the hills behind.
const TRACE_STEP = 40;
const SKYLINE = [
  ...[119, 124, 136, 136, 140, 149, 158, 166, 155, 142, 130, 119, 110, 104, 103, 110, 123, 138],
  ...[141, 142, 140, 135, 129, 120, 109, 97, 83, 69, 65, 73, 89, 107, 117, 111, 108, 113, 123],
  ...[136, 150, 155, 144, 132, 122, 112, 104, 101, 105, 115, 130, 143, 141, 136, 137, 132, 124],
];
const RIDGE = [
  ...[119, 124, 136, 149, 161, 168, 175, 181, 186, 186, 184, 179, 170, 158, 146, 137, 136, 138],
  ...[141, 142, 140, 152, 162, 172, 176, 173, 168, 159, 149, 139, 131, 124, 117, 111, 108, 113],
  ...[
    123, 136, 150, 155, 171, 180, 184, 183, 177, 167, 155, 148, 150, 157, 160, 155, 137, 132, 124,
  ],
];

// The outer edges of a tile, this wide, are the same in all tiles. So nothing stands there.
export const FREE_EDGE = 90;

function readTrace(trace, x) {
  const at = Math.min(trace.length - 1.001, Math.max(0, x / TRACE_STEP));
  const index = Math.floor(at);
  return trace[index] + (trace[index + 1] - trace[index]) * (at - index);
}

// The value at x on a smooth line through points [x, value], flat at each point.
function readCurve(points, x) {
  const next = points.findIndex(([to]) => to >= x);
  if (next <= 0) return next === 0 ? points[0][1] : points.at(-1)[1];
  const [[fromX, from], [toX, to]] = [points[next - 1], points[next]];
  const share = (x - fromX) / (toX - fromX);
  return from + (to - from) * share * share * (3 - 2 * share);
}

// shape: { isMirrored, sideways, down }, the last two as points [x, units]: from how much further right the
// column at x comes, and how much lower it lies. Returns the ground of a tile:
// - getSkyline(x), getRidge(x): the rows where the land and the front hills start.
// - columns: for each column of the tile, the column of the sheet it comes from, and how much lower it lies.
export function shapeLand({ isMirrored = false, sideways = [], down = [] }) {
  const rightEdge = TILE_WIDTH - FREE_EDGE;
  const closed = (points) => [[0, 0], [FREE_EDGE, 0], ...points, [rightEdge, 0], [TILE_WIDTH, 0]];
  const [moves, drops] = [closed(sideways), closed(down)];
  const getSource = (x) => {
    const place = x + readCurve(moves, x);
    return isMirrored ? TILE_WIDTH - 1 - place : place;
  };
  const getDrop = (x) => readCurve(drops, x);
  return {
    getSkyline: (x) => readTrace(SKYLINE, getSource(x)) + getDrop(x),
    getRidge: (x) => readTrace(RIDGE, getSource(x)) + getDrop(x),
    columns: Array.from({ length: TILE_WIDTH }, (_, x) => ({
      from: getSource(x),
      drop: getDrop(x),
    })),
  };
}

// How soft the line is where a hill goes down into a filled valley, in rows.
const VALLEY_SOFTNESS = 16;

// The land behind a city: no valley is lower than this row, so the furthest houses and trees stand on grass and not
// on the sky. The hills stay as they are painted.
export function fillValleys(row) {
  const getSkyline = (x) => {
    const painted = readTrace(SKYLINE, x);
    const near = Math.max(0, VALLEY_SOFTNESS - Math.abs(painted - row)) / VALLEY_SOFTNESS;
    return Math.min(painted, row) - (near * near * VALLEY_SOFTNESS) / 4;
  };
  return {
    getSkyline,
    columns: Array.from({ length: TILE_WIDTH }, (_, x) => ({
      from: x,
      drop: getSkyline(x) - readTrace(SKYLINE, x),
    })),
  };
}
