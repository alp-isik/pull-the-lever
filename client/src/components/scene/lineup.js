// The people and things of one track, each with its spot and the spot where it lies after a hit.
// The scene draws them, and the drive and its timing hit them, from this one list.
import { getCast, getPlace, isThing } from "./cast.js";
import {
  DOLL_MIDDLE_X,
  getDollX,
  getFeetY,
  getLyingSpot,
  getPassengerExit,
  getPassengerLyingSpot,
  PASSENGER_SCALE,
  PLAYER_ON_TRACK,
  THING_REST,
} from "./geometry.js";
import { getSprite } from "./sprites.js";

// How each place (cast.js) puts a doll on its spot. x, y: the middle between its feet.
// startScale: how big the doll is at the start of its flight, when that is not its full size.
// isHiddenUntilHit: something else shows the doll before the hit: the picture of the player at the
// lever, or a window of the tram.
const PLACES = {
  track: (side, count, index) => ({
    x: getDollX(count, index),
    y: getFeetY(side),
    lying: getLyingSpot(side, count, index),
    isHiddenUntilHit: false,
  }),
  lever: (side) => ({
    x: DOLL_MIDDLE_X,
    y: PLAYER_ON_TRACK.y,
    lying: getLyingSpot(side, 1, 0),
    isHiddenUntilHit: true,
  }),
  tram: (side, count, index) => ({
    ...getPassengerExit(),
    lying: getPassengerLyingSpot(index),
    isHiddenUntilHit: true,
    startScale: PASSENGER_SCALE,
  }),
};

// stake: { label, people }. Returns { place, items }, with the items from left to right:
// - name: its pictures. kind: "doll", "car" or "bag" (kinds.js).
// - reach: how far its left edge is from x, where the tram touches it.
export function getLineup(side, { label, people }) {
  const place = getPlace(side, label);
  const names = getCast(side, label, people);
  const items = names.map((name, index) => {
    const item = { name, side, index, ...PLACES[place](side, names.length, index) };
    if (isThing(name)) {
      return {
        ...item,
        kind: name,
        rest: THING_REST[name][side],
        reach: getSprite(`things/${name}`).reach,
      };
    }
    return { ...item, kind: "doll", reach: getSprite(`dolls/${name}/worried`).reach };
  });
  return { place, items };
}

// How the people on the other track look after the hit. They cry when someone died. A crash where
// nobody on the tracks died shocks them. Nobody is happy.
// hitLineup: the lineup of the picked track.
export function getReaction(hitLineup) {
  const isCrash = hitLineup.place === "tram" || isThing(hitLineup.items[0].name);
  if (isCrash) {
    return "worried";
  }
  return "crying";
}
