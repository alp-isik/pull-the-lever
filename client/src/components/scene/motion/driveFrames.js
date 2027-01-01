// The keyframes of every drive of the tram: its move, its painted views and the camera that follows it (camera.js).
// They are worked out once, when the page loads, from the routes (stagings.js) and the times (timing.js). drive.js
// plays them.
import { isDerailed } from "../cast/lineup.js";
import { DERAIL } from "../geometry.js";
import { getShownView, getTramPose, getTramTransform, getViewStyle } from "../tram/tramPose.js";
import { TRAM_VIEWS } from "../tram/tramViews.js";
import { getStaging } from "../useStaging.js";
import {
  DERAIL_CAMERA,
  followDerail,
  followDriveOn,
  followFreshTram,
  followVote,
  getShare,
} from "./camera.js";
import { getArc } from "./flight.js";
import {
  DERAIL_FLIGHT_SECONDS,
  getDistanceAt,
  getDriveSeconds,
  getLeaveRailsSeconds,
  SAMPLES,
} from "./timing.js";

// A derailed tram flies this high above the straight way from the rails to the grass, and its nose
// goes down by this many degrees.
const DERAIL_HOP = 55;
const DERAIL_TURN = 12;

// The poses of a whole drive on a route, each with its time as a share of the drive (offset). There is
// one more pose where the tram changes to its next painted view, so the picture changes at the
// moment that the hits count with (tramPose.js: getTouchDistance).
function getDrivePoses(route) {
  const seconds = getDriveSeconds(route);
  const getPose = (offset) => ({
    ...getTramPose(getStaging().routes[route], getDistanceAt(route, seconds * offset)),
    offset,
  });
  const poses = [getPose(0)];
  for (let step = 1; step <= SAMPLES; step++) {
    const next = getPose(step / SAMPLES);
    const before = poses.at(-1);
    if (getShownView(next) !== getShownView(before)) {
      poses.push(findViewChange(getPose, before, next));
    }
    poses.push(next);
  }
  return poses;
}

// The first pose with another view than the pose before it, to a 1000th of a sample.
function findViewChange(getPose, before, next) {
  let last = before;
  let first = next;
  for (let halving = 0; halving < 10; halving++) {
    const middle = getPose((last.offset + first.offset) / 2);
    if (getShownView(middle) === getShownView(before)) {
      last = middle;
    } else {
      first = middle;
    }
  }
  return first;
}

// The keyframes of one painted view. Where it comes or goes, two keyframes at the same time change
// the opacity at once: the next view takes its place, and the tram never looks see-through.
function getViewKeyframes(poses, index) {
  return poses.flatMap(({ views, offset }, sample) => {
    const keyframe = { ...getViewStyle(views[index]), offset };
    const opacityBefore = poses[Math.max(0, sample - 1)].views[index].opacity;
    if (opacityBefore === keyframe.opacity) {
      return [keyframe];
    }
    return [{ ...keyframe, opacity: opacityBefore }, keyframe];
  });
}

// The keyframes of a drive: the tram's move, the opacity and the turn of each view, and the camera.
// getCamera: the camera's transform at a pose.
function makeDrive(seconds, poses, getCamera) {
  return {
    seconds,
    move: poses.map((pose) => ({ transform: getTramTransform(pose), offset: pose.offset })),
    views: TRAM_VIEWS.map((view, index) => getViewKeyframes(poses, index)),
    camera: poses.map((pose) => ({ transform: getCamera(pose), offset: pose.offset })),
  };
}

function makeDriveAfterVote(route) {
  return makeDrive(getDriveSeconds(route), getDrivePoses(route), followVote);
}

// The drive on to this tile.
function makeDriveOn(route) {
  const way = getStaging().routes[route];
  return makeDrive(getDriveSeconds(route), getDrivePoses(route), (pose) =>
    followDriveOn(pose, way),
  );
}

// The drive after a pull with passengers in the tram: down the turnout as usual, then off the rails,
// nose down, to the grass. There the wreck takes its place (Wreck.jsx).
function makeDerail() {
  const leaveSeconds = getLeaveRailsSeconds();
  const landSeconds = leaveSeconds + DERAIL_FLIGHT_SECONDS;
  const seconds = landSeconds + DERAIL_CAMERA[1];
  const { bottom } = getStaging().routes;
  const leavePose = getTramPose(bottom, getDistanceAt("bottom", leaveSeconds));
  const { land } = DERAIL;
  const poses = Array.from({ length: SAMPLES + 1 }, (_, step) => {
    const offset = step / SAMPLES;
    const time = offset * seconds;
    if (time <= leaveSeconds) {
      return { ...getTramPose(bottom, getDistanceAt("bottom", time)), offset };
    }
    const share = getShare(time, [leaveSeconds, landSeconds]);
    const hop = DERAIL_HOP * getArc(share);
    return {
      ...leavePose,
      x: leavePose.x + (land.x - leavePose.x) * share,
      y: leavePose.y + (land.y - leavePose.y) * share - hop,
      turn: DERAIL_TURN * share,
      offset,
    };
  });
  return makeDrive(seconds, poses, ({ offset }) => followDerail(offset * seconds, landSeconds));
}

// The drive of the next tram after a crash, past the wreck to this tile.
function makeFreshDrive() {
  return makeDrive(getDriveSeconds("fresh"), getDrivePoses("fresh"), followFreshTram);
}

// "top", "bottom" and "derail": the drive after a vote. "on", "onAfterPull" and "fresh": the drive on to the next
// tile.
function makeDrives() {
  return {
    top: makeDriveAfterVote("top"),
    bottom: makeDriveAfterVote("bottom"),
    derail: makeDerail(),
    on: makeDriveOn("on"),
    onAfterPull: makeDriveOn("onAfterPull"),
    fresh: makeFreshDrive(),
  };
}

// Those of each staging, made once.
const madeDrives = {};
function getDrives() {
  const { name } = getStaging();
  madeDrives[name] ??= makeDrives();
  return madeDrives[name];
}
// When the page loads, so the click that starts the drive has less to do.
getDrives();

// The drive after a vote on side ("top" or "bottom"). stakes: { top, bottom }.
export function getDriveAfterVote(stakes, side) {
  return isDerailed(stakes, side) ? getDrives().derail : getDrives()[side];
}

// Which tram drives on from the round before: the same one, or a fresh one after a crash.
export function getDriveOn({ stakes, pickedSide }) {
  if (isDerailed(stakes, pickedSide)) {
    return getDrives().fresh;
  }
  return pickedSide === "bottom" ? getDrives().onAfterPull : getDrives().on;
}
