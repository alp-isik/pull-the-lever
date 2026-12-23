// Who and what the trolley hit in a whole game, from the picks of the player. The group photo of the end
// screen shows them, and its board counts them.
// Plain JavaScript without React, so the tests can run it without a browser.
import { getCast, getPlace, getRoles } from "../scene/cast/cast.js";

// The car of the ex is on the track in these two dilemmas. It is one car, so the photo shows it once.
export const EX_CAR_KEYS = ["stranger-or-car", "ex-or-car"];

export function isExCar({ name, key }) {
  return name === "car" && EX_CAR_KEYS.includes(key);
}

// Somebody of the player has a name of his own, from the label: "Your mom" is "your mom". Anybody else gets null.
function getOwnName({ key, trackLabel, peopleOnTrack }) {
  if (key === "brother-or-husband" && !/^your /i.test(trackLabel)) {
    return "your brother's husband";
  }
  return peopleOnTrack === 1 && /^your /i.test(trackLabel) ? `your ${trackLabel.slice(5)}` : null;
}

// picks: from the summary, each with key, pickedPosition, trackLabel and peopleOnTrack.
// Returns one item for each doll or thing, the same ones that lay on the tracks:
// - name, role: see cast.js. key: of its dilemma, or null for one from the admin form.
// - ownName: such as "your mom", or null.
// - isTied: true for a doll that lay on the track in ropes.
export function getHits(picks) {
  return picks.flatMap((pick) => {
    const { key, pickedPosition, trackLabel, peopleOnTrack } = pick;
    // The same as SIDES in play/sides.js, which needs a browser.
    const side = pickedPosition === 0 ? "top" : "bottom";
    const isTied = getPlace(side, trackLabel) === "track";
    const roles = getRoles(side, trackLabel, peopleOnTrack);
    const ownName = getOwnName(pick);
    return getCast(side, trackLabel, peopleOnTrack).map((name, index) => ({
      name,
      role: roles[index],
      key,
      ownName,
      isTied,
    }));
  });
}
