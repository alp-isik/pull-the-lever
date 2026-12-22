// The ride as one part of the app that loads only when the player comes near the tram (useTramChange.js), so a first
// visit loads nothing of it.
import { loadRideSounds } from "../../../sounds.js";
import { loadRidePictures } from "./Rider.jsx";

export { playRide } from "./playRide.js";
export { RiderAtDoor, RiderAtWindow, RiderOnGrass } from "./Rider.jsx";

// The sounds do not hold it up.
export async function loadRide() {
  loadRideSounds();
  await loadRidePictures();
}
