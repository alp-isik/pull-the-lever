// The tram's pose at each point of its drive: where it is, which painted view shows (the tram
// turns as it takes the bend), and how far each view's pantograph reaches up to touch the wire.
import {
  BOTTOM_WIRE,
  getLineY,
  getPointAt,
  ROUTES,
  TOP_WIRE,
  WIRE_HALF_THICKNESS,
} from "./geometry.js";
import { getSprite } from "./sprites.js";

// The 4 painted views, from the side to turned about 45 degrees toward the viewer.
// slope: the angle of the tram's floor in the picture, in degrees (the camera looks from above,
// so a 45 degree turn looks like 32). The other numbers are shares of the image's width or height:
// anchor: the middle between the wheels, where the tram sits on the track. pantographX: the middle
// of the pantograph. barTop and barBottom: the top and bottom of the bar that touches the wire.
// roof: where the pantograph's arms meet the roof.
export const TRAM_VIEWS = [
  {
    name: "tram-0",
    slope: 0,
    anchor: [0.498, 0.969],
    pantographX: 0.625,
    barTop: 0.02,
    barBottom: 0.08,
    roof: 0.258,
  },
  {
    name: "tram-15",
    slope: 9,
    anchor: [0.43, 0.924],
    pantographX: 0.61,
    barTop: 0.02,
    barBottom: 0.087,
    roof: 0.25,
  },
  {
    name: "tram-30",
    slope: 17,
    anchor: [0.368, 0.902],
    pantographX: 0.586,
    barTop: 0.02,
    barBottom: 0.109,
    roof: 0.272,
  },
  {
    name: "tram-45",
    slope: 32,
    anchor: [0.324, 0.864],
    pantographX: 0.564,
    barTop: 0.02,
    barBottom: 0.136,
    roof: 0.276,
  },
];
// The pantograph's arms and bar take this share of the image's width on each side of its middle.
export const PANTOGRAPH_HALF_WIDTH = 0.16;
// The tram tilts at most this many degrees to sit on the curve between two views.
const MAX_TILT = 12;

// Where a view's image and parts are, in scene units from the anchor.
export function getViewLayout(view) {
  const { width, height } = getSprite(view.name);
  const toX = (share) => (share - view.anchor[0]) * width;
  const toY = (share) => (share - view.anchor[1]) * height;
  return {
    imageX: toX(0),
    imageY: toY(0),
    imageWidth: width,
    imageHeight: height,
    pantographLeft: toX(view.pantographX - PANTOGRAPH_HALF_WIDTH),
    pantographRight: toX(view.pantographX + PANTOGRAPH_HALF_WIDTH),
    pantographX: toX(view.pantographX),
    barTop: toY(view.barTop),
    barBottom: toY(view.barBottom),
    roof: toY(view.roof),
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

// Where the tram is at distance along a side's route, which views show, its tilt, and where the
// top of each view's pantograph bar is before it moves to the wire.
function getPlacement(side, distance) {
  const point = getPointAt(ROUTES[side], distance);
  const position = getViewPosition(point.angle);
  const below = Math.floor(position);
  const above = Math.min(below + 1, TRAM_VIEWS.length - 1);
  const shownSlope =
    TRAM_VIEWS[below].slope +
    (TRAM_VIEWS[above].slope - TRAM_VIEWS[below].slope) * (position - below);
  const tilt = clamp(point.angle - shownSlope, -MAX_TILT, MAX_TILT);
  const radians = (tilt * Math.PI) / 180;
  const contacts = TRAM_VIEWS.map((view) => {
    const layout = getViewLayout(view);
    return {
      x: point.x + layout.pantographX * Math.cos(radians) - layout.barTop * Math.sin(radians),
      y: point.y + layout.pantographX * Math.sin(radians) + layout.barTop * Math.cos(radians),
    };
  });
  return { point, position, tilt, radians, contacts };
}

// The wire over the bend follows the path of the pantograph's top as the tram takes the bend,
// moved up or down from the top wire's height to the bottom wire's height on the way. Then each
// view's arms stretch only a little between the straight tracks' values. It starts and ends
// where the tram drives straight, so it meets the painted wires.
const BEND_WIRE_START = 190;
const BEND_WIRE_END = 830;
// A moving average over this many points on each side smooths out the jumps between views.
const BEND_WIRE_SMOOTHING = 8;

function makeBendWire() {
  const contacts = [];
  for (let distance = BEND_WIRE_START; distance <= BEND_WIRE_END; distance += 5) {
    const { position, contacts: viewContacts } = getPlacement("bottom", distance);
    const below = Math.floor(position);
    const above = Math.min(below + 1, TRAM_VIEWS.length - 1);
    const share = position - below;
    const mix = (axis) =>
      viewContacts[below][axis] + (viewContacts[above][axis] - viewContacts[below][axis]) * share;
    contacts.push([mix("x"), mix("y")]);
  }
  const [firstX, firstY] = contacts[0];
  const [lastX, lastY] = contacts.at(-1);
  const startLift = firstY - getLineY(TOP_WIRE, firstX);
  const endLift = lastY - getLineY(BOTTOM_WIRE, lastX);
  const lifted = contacts.map(([x, y], index) => {
    const share = index / (contacts.length - 1);
    const eased = share * share * (3 - 2 * share);
    return [x, y - startLift - (endLift - startLift) * eased];
  });
  return lifted.map(([x, y], index) => {
    if (index < BEND_WIRE_SMOOTHING || index >= lifted.length - BEND_WIRE_SMOOTHING) {
      return [x, y];
    }
    const nearby = lifted.slice(index - BEND_WIRE_SMOOTHING, index + BEND_WIRE_SMOOTHING + 1);
    return [x, nearby.reduce((sum, point) => sum + point[1], 0) / nearby.length];
  });
}

export const BEND_WIRE = makeBendWire();

export const BEND_WIRE_PATH = `M${BEND_WIRE.map((point) => point.join(" ")).join(" L")}`;

// The y where a pantograph at x touches the wire over a side's route. The bottom route leaves the
// top wire for the bend wire, then the bend wire for the bottom wire.
function getWireContactY(side, x) {
  if (side === "top" || x < BEND_WIRE[0][0]) {
    return getLineY(TOP_WIRE, x) + WIRE_HALF_THICKNESS;
  }
  if (x <= BEND_WIRE.at(-1)[0]) {
    return getLineY(BEND_WIRE, x) + WIRE_HALF_THICKNESS;
  }
  return getLineY(BOTTOM_WIRE, x) + WIRE_HALF_THICKNESS;
}

// The pose of the tram on a side's route, distance from its start.
// Each view: opacity, and barShift, how far the pantograph's bar moves down (up when it is
// below zero) to touch the wire, and armsScale, how much its arms stretch to follow it.
export function getTramPose(side, distance) {
  const { point, position, tilt, radians, contacts } = getPlacement(side, distance);
  const views = TRAM_VIEWS.map((view, index) => {
    const layout = getViewLayout(view);
    const contact = contacts[index];
    const barShift = (getWireContactY(side, contact.x) - contact.y) / Math.cos(radians);
    const armsLength = layout.roof - layout.barBottom;
    return {
      opacity: getViewOpacity(position, index),
      barShift,
      armsScale: (armsLength - barShift) / armsLength,
    };
  });
  return { x: point.x, y: point.y, tilt, views };
}
