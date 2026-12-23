// Where the camera of the scene stands, as CSS transforms of the layers that it moves: at its wait, at
// its place after a drive, and on its way with the tram in each kind of drive (drive.js).
import { PLAYER_END_X, SCENE_HEIGHT, STAGE, STEP, TILE_WIDTH, WHOLE_ROUND } from "../geometry.js";
import { getStaging } from "../useStaging.js";

// While the tram drives from the first of these x to the second, the camera moves from its wait
// to its place after the drive.
const CAMERA_FOLLOW = [930, 1530];
// On the drive on after a pull, the camera steps down in this part of the drive (shares of its
// time), and the dolls left on the upper track of the last tile fade out in this part of the
// step, before they would stand on the backdrop.
const STEP_PART = [0.2, 1];
const FADE_PART = [0.05, 0.35];
// The camera moves to the crash from this many seconds before the tram lands until this many after.
export const DERAIL_CAMERA = [0.5, 0.9];
// The next tram after a crash comes from out of sight. The camera waits for it, and moves to the
// next turnout in this part of the drive (shares of its time).
const FRESH_CAMERA_PART = [0.12, 0.95];

// Where the camera stands after a drive, as a CSS length from x 0. On a phone it stands still. A wide window that is
// wide enough shows the whole round. In a narrower one the camera stands at cameraX, or further right when the
// left edge would cut through the player. The big factor makes a switch between the two.
function getRest(cameraX) {
  if (getStaging().isStill) {
    return `calc(${cameraX} * var(--unit))`;
  }
  const past = `max(${cameraX} * var(--unit), ${PLAYER_END_X} * var(--unit) + 50cqw)`;
  const missingWidth = `${WHOLE_ROUND.width} * var(--unit) - 100cqw`;
  return `clamp(${WHOLE_ROUND.middleX} * var(--unit), (${missingWidth}) * 1000, ${past})`;
}

// The camera's two rests, as CSS variables for the scene's window.
export function getCameraRests() {
  const { camera } = getStaging();
  return {
    "--camera-after": getRest(camera.after),
    "--camera-derail": getRest(camera.derail),
  };
}

// The stage's left edge sits in the middle of the window. The camera stands at cameraX units, plus
// this share (restShare) of a rest, the name of one of getCameraRests.
export function getCameraTransform(cameraX, restShare = 0, rest = "--camera-after") {
  const x = STAGE.left - cameraX;
  return `translateX(calc(${x} * var(--unit) - ${restShare} * var(${rest})))`;
}

// The ground and the sprites move up when the camera looks lower (cameraY grows). The far layer
// does not move up and down. A percent of the layer's own height, like the camera's x.
export function getDropTransform(cameraY) {
  return `translateY(${(-cameraY / SCENE_HEIGHT) * 100}%)`;
}

function smoothStep(value) {
  const share = Math.min(1, Math.max(0, value));
  return share * share * (3 - 2 * share);
}

// How far value is on its way from one number to another, from 0 to 1.
export function getShare(value, [from, to]) {
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
}

// The camera on its way from its wait to a rest (getCameraRests). share: 0 is the wait, 1 the rest.
function moveToRest(share, rest) {
  return getCameraTransform(getStaging().camera.wait * (1 - share), share, rest);
}

// The camera on its way from a rest in the tile before to its wait in this tile. share: 0 is the
// rest, 1 the wait.
function moveFromRest(share, rest) {
  return getCameraTransform(
    getStaging().camera.wait * share - TILE_WIDTH * (1 - share),
    1 - share,
    rest,
  );
}

// After a vote, the camera follows the tram, which is at x.
export function followVote({ x }) {
  return moveToRest(smoothStep(getShare(x, CAMERA_FOLLOW)), "--camera-after");
}

// On the drive on to this tile, the camera starts where the drive after the vote left it, keeps the same
// distance to the tram, and that distance moves smoothly to the one of this tile's wait.
// offset: the time of the drive so far, as a share. route: the way of the tram (stagings.js).
export function followDriveOn({ x, offset }, { points }) {
  // Where the tram stopped, in the coordinates of the tile before.
  const stopX = points[0][0] + TILE_WIDTH;
  const endLead = getStaging().camera.wait - points.at(-1)[0];
  const share = smoothStep(offset);
  return getCameraTransform(x + endLead * share - stopX * (1 - share), 1 - share);
}

// On the ride on (ride/rideOnPlan.js) the camera moves from its rest to the tram that waits for the player, and goes
// with it to this tile. It is there when he is, so he stays in the picture of a phone all the way.
// It stands this far right of the tram, and at the end as far as the wait of this tile is.
const RIDE_LEAD = 110;

// times: see getCatchTimes in rideOnPlan.js. getTramX: where the tram is, at a time in ms.
// samples: how many steps it has.
export function makeRideCamera({ inside, leaves, stands }, getTramX, samples) {
  const endLead = getStaging().camera.wait - getTramX(stands);
  return Array.from({ length: samples + 1 }, (_, step) => {
    const offset = step / samples;
    const at = offset * stands;
    const toTram = smoothStep(getShare(at, [0, inside]));
    const lead = RIDE_LEAD + (endLead - RIDE_LEAD) * smoothStep(getShare(at, [leaves, stands]));
    const x = -TILE_WIDTH * (1 - toTram) + (getTramX(at) + lead) * toTram;
    return { transform: getCameraTransform(x, 1 - toTram), offset };
  });
}

// When the tram derails, the camera moves to the crash. time: since the tram set off, and landSeconds:
// when it lands on the grass.
export function followDerail(time, landSeconds) {
  const times = [landSeconds - DERAIL_CAMERA[0], landSeconds + DERAIL_CAMERA[1]];
  return moveToRest(smoothStep(getShare(time, times)), "--camera-derail");
}

// The next tram after a crash drives to this tile, and the camera meets it there.
export function followFreshTram({ offset }) {
  return moveFromRest(smoothStep(getShare(offset, FRESH_CAMERA_PART)), "--camera-derail");
}

// The camera's step down on the drive on after a pull: keyframes for the layers that move up and
// down, and for the dolls left on the upper track of the last tile.
// samples: how many steps it has.
export function makeStepDown(samples) {
  const offsets = Array.from({ length: samples + 1 }, (_, step) => step / samples);
  const shares = offsets.map((offset) => smoothStep(getShare(offset, STEP_PART)));
  return {
    drop: offsets.map((offset, index) => ({
      transform: getDropTransform(-STEP * (1 - shares[index])),
      offset,
    })),
    fade: offsets.map((offset, index) => ({
      opacity: 1 - getShare(shares[index], FADE_PART),
      offset,
    })),
  };
}
