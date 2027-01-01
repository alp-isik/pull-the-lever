// The people and things of one track, each with its spot and the spot where it lies after a hit.
// The scene draws them, and the drive and its timing hit them, from this one list.
import {
  DOLL_MIDDLE_X,
  getBaseY,
  getDollX,
  getPassengerExit,
  getSolesY,
  PASSENGER_SCALE,
  PLAYER_ON_TRACK,
  SPRITE_MARGIN,
} from "../geometry.js";
import { getDollFolder, getEdge, getSprite } from "../pictures/sprites.js";
import { getVoices } from "../sound/voices.js";
import { getStaging } from "../useStaging.js";
import { getCast, getPlace, isThing, LOOKS_LIKE } from "./cast.js";

// How each place (cast.js) puts a doll on its spot. x, y: the middle between its soles.
// isTied: the people on a track lie there tied up.
// startScale: how big the doll is at the start of its flight, when that is not its full size.
// isHiddenUntilHit: something else shows the doll before the hit: the picture of the player at the
// lever, or a window of the tram.
const SPOTS = {
  track: (side, count, index) => ({
    x: getDollX(count, index),
    y: getSolesY(side),
    lying: getStaging().getLyingSpot(side, count, index),
    isTied: true,
    isHiddenUntilHit: false,
  }),
  lever: (side) => ({
    x: DOLL_MIDDLE_X,
    y: PLAYER_ON_TRACK.y,
    lying: getStaging().getLyingSpot(side, 1, 0),
    isTied: false,
    isHiddenUntilHit: true,
  }),
  tram: (side, count, index) => ({
    ...getPassengerExit(),
    lying: getStaging().getPassengerLyingSpot(index),
    isTied: false,
    isHiddenUntilHit: true,
    startScale: PASSENGER_SCALE,
  }),
};

// The outline of the left side of an item, where the tram hits it, as points ({ x, y }) in the scene.
// The picture stands on the item's spot (Sprite.jsx).
export function getItemEdge({ kind, name, folder, x, y }) {
  const sprite = kind === "doll" ? `${folder}/scared` : `things/${name}`;
  const { width, height, middleX } = getSprite(sprite);
  const left = x - (middleX || width / 2);
  const top = y + SPRITE_MARGIN - height;
  return getEdge(sprite).map((point) => ({ x: left + point.x, y: top + point.y }));
}

// stake: { label, people }. Returns { place, items }, with the items from left to right:
// - name: who or what it is. kind: "doll", "car" or "bag" (kinds.js).
// - folder: the pictures of a doll (sprites.js), and deadFolder: the one with its dead picture. voice: of a doll
//   (voices.js). isTearless: it never shows its crying picture.
export function getLineup(side, { label, people }) {
  const place = getPlace(side, label);
  const names = getCast(side, label, people);
  const voices = getVoices(names);
  const items = names.map((name, index) => {
    const item = { name, side, index, ...SPOTS[place](side, names.length, index) };
    if (isThing(name)) {
      return { ...item, kind: name, y: getBaseY(side), rest: getStaging().thingRest[name][side] };
    }
    return {
      ...item,
      kind: "doll",
      folder: getDollFolder(LOOKS_LIKE[name] ?? name, item.isTied),
      deadFolder: getDollFolder(name, item.isTied),
      isTearless: name in LOOKS_LIKE,
      voice: voices[index],
    };
  });
  return { place, items };
}

// stakes: { top, bottom }, what stands on each track, as { label, people }. Returns the lineup of each.
export function getLineups(stakes) {
  return { top: getLineup("top", stakes.top), bottom: getLineup("bottom", stakes.bottom) };
}

// True when a pull derails the tram: there are passengers in it (cast.js: getPlace).
// stakes: { top, bottom }, pickedSide: the answer, or null.
export function isDerailed(stakes, pickedSide) {
  return pickedSide === "bottom" && getLineup("bottom", stakes.bottom).place === "tram";
}

// How the people on the other track look after the hit. They cry when someone died. A crash where
// nobody on the tracks died shocks them. Nobody is happy.
// hitLineup: the lineup of the picked track.
export function getReaction(hitLineup) {
  const isCrash = hitLineup.place === "tram" || isThing(hitLineup.items[0].name);
  if (isCrash) {
    return "scared";
  }
  return "crying";
}

// How a round ended: which track's dolls are dead, how the others look, and if the tram crashed.
export function getRoundEnd({ stakes, pickedSide }) {
  const lineups = getLineups(stakes);
  return {
    lineups,
    isPulled: pickedSide === "bottom",
    isCrashed: isDerailed(stakes, pickedSide),
    states: {
      top: pickedSide === "top" ? "dead" : "left",
      bottom: pickedSide === "bottom" ? "dead" : "left",
    },
    face: getReaction(lineups[pickedSide]),
  };
}
