// The front door of the waiting tram, where the player gets in and out.
import { PASSENGER_SCALE } from "../geometry.js";
import { WAITING_POSE } from "../tram/tramPose.js";
import { getViewLayout, TRAM_VIEWS } from "../tram/tramViews.js";

// Its left and top edge, its width and its height, as shares of the picture of the first view.
const SHARES = [0.862, 0.296, 0.102, 0.494];
// The gravel in front of the door is this far under the wheels.
const FOOT_BELOW_WHEELS = 15;

function getDoor() {
  const { imageX, imageY, imageWidth, imageHeight } = getViewLayout(TRAM_VIEWS[0]);
  const [x, y, width, height] = SHARES;
  return {
    x: imageX + x * imageWidth,
    y: imageY + y * imageHeight,
    width: width * imageWidth,
    height: height * imageHeight,
  };
}

// In scene units from the anchor of the tram (tramViews.js).
export const DOOR = getDoor();

// Where the player stands in the door, and on the gravel in front of it: the middle of the shoes, in the scene.
// scale: how big he is there.
export const DOOR_SILL = {
  x: WAITING_POSE.x + DOOR.x + DOOR.width / 2,
  y: WAITING_POSE.y + DOOR.y + DOOR.height,
  scale: PASSENGER_SCALE,
};
export const DOOR_FOOT = { x: DOOR_SILL.x, y: WAITING_POSE.y + FOOT_BELOW_WHEELS };
