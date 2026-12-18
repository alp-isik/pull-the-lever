// The tram's pose at each point of its drive: where it is, which painted view shows (the tram
// turns toward the viewer as it takes the curve down), and how far it tilts.
import { getPointAt, ROUTES, SPRITE_MARGIN } from "./geometry.js";
import { getSprite } from "./sprites.js";

// The 4 painted views, from the side to turned about 45 degrees toward the viewer.
// slope: the angle of the tram's floor in the picture, in degrees (the camera looks from above,
// so a 45 degree turn looks like 32). anchor: the middle between the wheels, where the tram sits
// on the track, as shares of the image's width and height.
export const TRAM_VIEWS = [
  { name: "tram-0", slope: 0, anchor: [0.498, 0.969] },
  { name: "tram-15", slope: 9, anchor: [0.43, 0.924] },
  { name: "tram-30", slope: 17, anchor: [0.368, 0.902] },
  { name: "tram-45", slope: 32, anchor: [0.324, 0.864] },
];
// The tram tilts at most this many degrees to sit on the curve between two views. Every route
// runs level or down, so the tram never tilts up far.
const MAX_TILT = 12;

// Where a view's image is, in scene units from the anchor.
export function getViewLayout(view) {
  const { width, height } = getSprite(view.name);
  return {
    imageX: -view.anchor[0] * width,
    imageY: -view.anchor[1] * height,
    imageWidth: width,
    imageHeight: height,
  };
}

// Which view fits a direction: a position from 0 (the first view) to 3 (the last), between the
// two views whose slopes are around it.
function getViewPosition(angle) {
  const last = TRAM_VIEWS.length - 1;
  if (angle <= TRAM_VIEWS[0].slope) {
    return 0;
  }
  if (angle >= TRAM_VIEWS[last].slope) {
    return last;
  }
  const after = TRAM_VIEWS.findIndex((view) => view.slope >= angle);
  const before = TRAM_VIEWS[after - 1].slope;
  return after - 1 + (angle - before) / (TRAM_VIEWS[after].slope - before);
}

// Between two views, the next one fades in on top of the one before, which stays solid until the
// next one covers it. So the tram never looks see-through.
function getViewOpacity(position, index) {
  const before = Math.floor(position);
  const share = position - before;
  if (index === before) {
    return share < 0.75 ? 1 : 0;
  }
  if (index === before + 1) {
    return clamp((share - 0.25) / 0.5, 0, 1);
  }
  return 0;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// How far the painted front of a view is from the anchor.
function getFrontReach(view) {
  const { imageX, imageWidth } = getViewLayout(view);
  return imageX + imageWidth - SPRITE_MARGIN;
}

// The pose of the tram on a route, distance from its start: x, y, its tilt in degrees, and the
// opacity of each view. frontX: where its front is.
export function getTramPose(route, distance) {
  const point = getPointAt(ROUTES[route], distance);
  const position = getViewPosition(point.angle);
  const below = Math.floor(position);
  const above = Math.min(below + 1, TRAM_VIEWS.length - 1);
  const shownSlope =
    TRAM_VIEWS[below].slope +
    (TRAM_VIEWS[above].slope - TRAM_VIEWS[below].slope) * (position - below);
  const reach = getFrontReach(TRAM_VIEWS[below]);
  const nextReach = getFrontReach(TRAM_VIEWS[above]);
  return {
    x: point.x,
    y: point.y,
    frontX: point.x + reach + (nextReach - reach) * (position - below),
    tilt: clamp(point.angle - shownSlope, -MAX_TILT, MAX_TILT),
    opacities: TRAM_VIEWS.map((view, index) => getViewOpacity(position, index)),
  };
}

// How far the tram drives along a route until its front touches something at x. The front only
// moves forward, so each step halves the part of the route that holds the touch.
export function getTouchDistance(route, x) {
  let before = 0;
  let after = ROUTES[route].length;
  while (after - before > 0.5) {
    const middle = (before + after) / 2;
    if (getTramPose(route, middle).frontX < x) {
      before = middle;
    } else {
      after = middle;
    }
  }
  return after;
}
