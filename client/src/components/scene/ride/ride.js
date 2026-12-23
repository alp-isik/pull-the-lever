// The ride as one part of the app (loadRide.js).
import { loadRideSounds } from "../../../sounds.js";
import { loadRidePictures } from "./Rider.jsx";

export {
  getBoarding,
  getBoardingSounds,
  getRideAlong,
  playRideAlong,
  startBoarding,
} from "./playAlong.js";
export { playRide } from "./playRide.js";
export { RiderAtDoor, RiderAtWindow, RiderInWaiting, RiderOnGrass } from "./Rider.jsx";
export { getRuns } from "./rideTimes.js";

// The sounds do not hold it up.
export async function loadRide() {
  loadRideSounds();
  await loadRidePictures();
}
