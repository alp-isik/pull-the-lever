// The two ways the scene is staged. The world, its tracks and its people are the same in both (geometry.js), and
// here is what differs: where the player stands, where the tram stops, where what it hits comes to rest, and
// where the camera stands.
// - "wide", for a computer and a tablet: the camera follows the tram.
// - "phone": the window is small, so the player stands in front, nearer to us and bigger. The picture stands still
//   from the question to the result: the player, the tram and everyone it hits are in it at the hit and after it.
// useStaging.js knows which one this screen has.
// All numbers are scene units. Plain JavaScript without React and without the browser, so the tests can read it.
import { BRANCH_POINTS, MAIN_Y, makeRoute, STEP, TILE_WIDTH, WAIT_X } from "./geometry.js";

// The top speed of the tram, in units per second.
const SPEED = 900;
// The next tram after a derailed one has a long way, so it drives faster.
const FRESH_SPEED = 1300;

// The tram's routes, along the middle line of the rails, each with its top speed:
// - "top" and "bottom": from the wait to the stop after the vote. stopX: where each of them ends.
// - "on" after "top", and "onAfterPull" after "bottom": from that stop, in the tile before, to the wait in this
//   tile. After a pull, the tile before lies one step higher, so its lower track leads straight on to this tile's
//   main track.
// - "fresh": the way of the next tram after a derailed one, from out of sight in the tile before, down its turnout
//   and past the wreck, to the wait in this tile.
const FRESH_START_X = 130;
// - "rideOn" and "rideOnAfterPull": the same way as "on" and "onAfterPull", with the player in the tram (ride/). He ran
//   to it before, so it hurries.
const RIDE_SPEED = 1300;
const RIDE_POWER = 2700;

function getRoutes({ stopX, onSpeed = SPEED }) {
  const wait = [WAIT_X, MAIN_Y];
  const getWayOn = (x) => [[x - TILE_WIDTH, MAIN_Y], wait];
  const freshWay = [[FRESH_START_X, MAIN_Y], ...BRANCH_POINTS];
  return {
    top: makeRoute([wait, [stopX.top, MAIN_Y]], SPEED),
    bottom: makeRoute([wait, ...BRANCH_POINTS, [stopX.bottom, MAIN_Y + STEP]], SPEED),
    on: makeRoute(getWayOn(stopX.top), onSpeed),
    onAfterPull: makeRoute(getWayOn(stopX.bottom), SPEED),
    rideOn: makeRoute(getWayOn(stopX.top), RIDE_SPEED, RIDE_POWER),
    rideOnAfterPull: makeRoute(getWayOn(stopX.bottom), RIDE_SPEED, RIDE_POWER),
    fresh: makeRoute([...freshWay.map(([x, y]) => [x - TILE_WIDTH, y - STEP]), wait], FRESH_SPEED),
  };
}

// The hit dolls come to rest further on than they lay. Each place is a little off (dx, dy) and turned (tilt, in
// degrees), so they look thrown. The band of grass behind the main track is not much higher than a dead doll, so
// there they lie close to the rails and only half as far off and turned (LYING_LOOSE): a doll that lies over the
// border looks as if it floats.
const LYING_OFFSETS = [
  { dx: 0, dy: 6, tilt: -7 },
  { dx: 6, dy: -5, tilt: 5 },
  { dx: -4, dy: 5, tilt: 9 },
  { dx: 3, dy: -6, tilt: -6 },
  { dx: 0, dy: 4, tilt: 4 },
];
const LYING_LOOSE = { top: 0.5, bottom: 1 };
const BAND_Y = 242;

function loosen({ x, y }, side, index) {
  const { dx, dy, tilt } = LYING_OFFSETS[index];
  const loose = LYING_LOOSE[side];
  return { x: x + dx * loose, y: y + dy * loose, tilt: tilt * loose };
}

// ---------- Wide ----------

// A dead doll is about 140 long at most, so they lie in one loose row.
const WIDE_ROW = { middleX: 1405, gap: 150, y: { top: BAND_Y, bottom: 568 } };
// The passengers of a derailed tram, past the wreck.
const WIDE_PASSENGERS_X = 1440;

const WIDE = {
  name: "wide",
  // The player stands at the lever on the grass below the main track, left of the turnout. x, y: the middle of
  // the base. scale: how big he is next to the people on the tracks. runSteps: how many steps he takes to the tram.
  player: { x: 546, y: 579, scale: 1, runSteps: 5 },
  // How he runs to the tram that stands after the drive (ride/rideOnPlan.js): in front of all that lies there,
  // and past the end of the track that the tram did not take. The two points that the curve bends to, by the picked side.
  // A low window shows only the rows down to 645 and fades out from 624 on (scene.css), so his shoes stay above that.
  rideWays: {
    top: [
      [1200, 600],
      [2550, 730],
    ],
    bottom: [
      [900, 620],
      [2400, 660],
    ],
  },
  // The camera: the scene unit in the middle of the window. It waits where the tram, the lever and the dolls on both
  // tracks are in view, and moves on during the drive. A window that is not wide enough for the whole round stops
  // past the player (camera.js).
  camera: { wait: 920, after: 1400, derail: 1290 },
  isStill: false,
  // Past the dead dolls.
  routes: getRoutes({ stopX: { top: 1972, bottom: 1972 } }),
  getLyingSpot(side, count, index) {
    const { middleX, gap, y } = WIDE_ROW;
    return loosen({ x: middleX + (index - (count - 1) / 2) * gap, y: y[side] }, side, index);
  },
  getPassengerLyingSpot(index) {
    const { gap, y } = WIDE_ROW;
    return loosen({ x: WIDE_PASSENGERS_X + index * gap, y: y.bottom }, "bottom", index);
  },
  // A thing comes to rest in the same place as the dolls. x, y: the middle of its base. notesReach: how far the
  // loose notes of the bag fly, as a share.
  thingRest: {
    car: { top: { x: 1500, y: 284 }, bottom: { x: 1500, y: 608 } },
    bag: { top: { x: 1500, y: 272 }, bottom: { x: 1500, y: 608 } },
  },
  notesReach: 1,
  // Where the lever comes to rest when the player stands on the track with it (ThrownLever.jsx): the middle under it.
  leverRest: { x: 1562, y: 614 },
};

// ---------- Phone ----------

const PHONE_CAMERA_X = 954;
// The last one of the row on the band ends at the edge of the window. They lie as close as they can.
const PHONE_BAND_ROW = { lastX: 1336, gap: 123 };
// In front of the lower track is more grass, so there they lie in two rows, by how many they are. The first one
// is drawn in front of the others (TrackItems.jsx).
const PHONE_GRASS = [
  [[1312, 574]],
  [
    [1186, 576],
    [1322, 574],
  ],
  [
    [1064, 576],
    [1194, 572],
    [1322, 576],
  ],
  [
    [1112, 652],
    [1250, 652],
    [1190, 572],
    [1322, 574],
  ],
  [
    [1050, 652],
    [1184, 654],
    [1316, 652],
    [1190, 572],
    [1322, 574],
  ],
];
// The passengers lie in front of the wreck, and the fifth one next to its nose.
const PHONE_PASSENGERS = [
  [1180, 672],
  [1300, 674],
  [1062, 662],
  [946, 666],
  [1352, 598],
];

const PHONE = {
  name: "phone",
  // In front of the turnout, on the way from which he runs to the tram past its left end.
  player: { x: 790, y: 705, scale: 1.3, runSteps: 6 },
  // After a pull he runs around what lies in front of the door.
  rideWays: {
    top: [
      [1200, 700],
      [2520, 770],
    ],
    bottom: [
      [1150, 715],
      [1760, 740],
    ],
  },
  camera: { wait: PHONE_CAMERA_X, after: PHONE_CAMERA_X, derail: PHONE_CAMERA_X },
  isStill: true,
  // After a pull it brakes in the picture, next to what it hit. On the main track it would hide the dead behind it,
  // so there it drives on out of sight. The camera then has further to go to the next tile than the tram, so the tram
  // takes its time.
  routes: getRoutes({ stopX: { top: 1972, bottom: 1220 }, onSpeed: 400 }),
  getLyingSpot(side, count, index) {
    if (side === "top") {
      const { lastX, gap } = PHONE_BAND_ROW;
      // The same distance between all of them: there is no room to spare.
      const x = lastX - (count - 1 - index) * gap;
      return { ...loosen({ x, y: BAND_Y }, side, index), x };
    }
    const [x, y] = PHONE_GRASS[count - 1][index];
    return loosen({ x, y }, side, index);
  },
  getPassengerLyingSpot(index) {
    const [x, y] = PHONE_PASSENGERS[index];
    return loosen({ x, y }, "bottom", index);
  },
  thingRest: {
    car: { top: { x: 1290, y: 284 }, bottom: { x: 1290, y: 640 } },
    bag: { top: { x: 1215, y: 272 }, bottom: { x: 1215, y: 640 } },
  },
  notesReach: 0.62,
  // In front of the dead player.
  leverRest: { x: 1330, y: 694 },
};

export const STAGINGS = { wide: WIDE, phone: PHONE };
