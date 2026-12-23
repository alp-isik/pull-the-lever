// Loads the ride (ride.js), a part of the app of its own, so a first visit loads nothing of it.

// The loaded part with its pictures, or null.
let ride = null;

// hasRider: the player rides along, so his pictures are needed. Gives the part, or null when it does not load.
export async function loadRide(hasRider = true) {
  try {
    const code = await import("./ride.js");
    if (hasRider) {
      await code.loadRide();
      ride = code;
    }
    return code;
  } catch {
    return null;
  }
}

// The part when all of it is there already, for a ride that can not wait.
export const getLoadedRide = () => ride;
