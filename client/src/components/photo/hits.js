// Who and what the trolley hit in a whole game, from the picks of the player. The group photo of the end
// screen shows them, and its board counts them.
// Plain JavaScript without React, so the tests can run it without a browser.
import { getCast, getPlace } from "../scene/cast/cast.js";

// picks: from the summary, each with key, pickedPosition, trackLabel and peopleOnTrack.
// Returns one item for each doll or thing, the same ones that lay on the tracks:
// - name: see cast.js. key: of its dilemma, or null for one from the admin form.
// - isTied: true for a doll that lay on the track in ropes.
export function getHits(picks) {
  return picks.flatMap(({ key, pickedPosition, trackLabel, peopleOnTrack }) => {
    // The same as SIDES in play/sides.js, which needs a browser.
    const side = pickedPosition === 0 ? "top" : "bottom";
    const isTied = getPlace(side, trackLabel) === "track";
    return getCast(side, trackLabel, peopleOnTrack).map((name) => ({ name, key, isTied }));
  });
}

// "doll-3" and "influencer-1" are one of a few dolls of the same kind: "doll" and "influencer".
export function getKind({ name }) {
  return name.replace(/-\d$/, "");
}
