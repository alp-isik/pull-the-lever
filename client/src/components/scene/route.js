// The ways of the tram, as rows of points: a curve as points, and the point at a distance along a route.

// Points along a cubic Bézier curve from its four points, without the first one.
export function sampleCurve([p0, p1, p2, p3], steps) {
  const points = [];
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    const k = 1 - t;
    const mix = (axis) =>
      k * k * k * p0[axis] +
      3 * k * k * t * p1[axis] +
      3 * k * t * t * p2[axis] +
      t * t * t * p3[axis];
    points.push([mix(0), mix(1)]);
  }
  return points;
}

// A route of the tram with the distance from its start to each point, so a point can be found by distance.
// topSpeed: how fast the tram drives there, in units per second. The routes: stagings.js.
export function makeRoute(points, topSpeed) {
  const distances = [0];
  for (let index = 1; index < points.length; index++) {
    const [x0, y0] = points[index - 1];
    const [x1, y1] = points[index];
    distances.push(distances[index - 1] + Math.hypot(x1 - x0, y1 - y0));
  }
  return { points, distances, length: distances.at(-1), topSpeed };
}

// The point at distance along a route. Before its start and past its end, the route goes straight on.
export function getPointAt(route, distance) {
  const { points, distances } = route;
  let index = 1;
  while (index < points.length - 1 && distances[index] < distance) {
    index++;
  }
  const [x0, y0] = points[index - 1];
  const [x1, y1] = points[index];
  const partLength = distances[index] - distances[index - 1];
  const share = partLength === 0 ? 0 : (distance - distances[index - 1]) / partLength;
  return {
    x: x0 + (x1 - x0) * share,
    y: y0 + (y1 - y0) * share,
  };
}
