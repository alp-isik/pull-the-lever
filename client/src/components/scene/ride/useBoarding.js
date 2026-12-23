// If the player gets on the tram after a vote, before it drives (boardPlan.js). He stays at the lever where he can not
// ride: when "You" stand on a track, now or in the next question, when the tram derails, with reduced motion, and when
// the ride has not loaded yet.
import { useState } from "react";
import { getLineup, isDerailed } from "../cast/lineup.js";
import { prefersReducedMotion } from "../motion/timing.js";
import { getLoadedRide } from "./loadRide.js";

const isPlayerOnTrack = (stakes) => getLineup("bottom", stakes.bottom).place === "lever";

function canBoard(stakes, pickedSide, nextStakes) {
  return (
    getLoadedRide() !== null &&
    !prefersReducedMotion() &&
    !isDerailed(stakes, pickedSide) &&
    !isPlayerOnTrack(stakes) &&
    !(nextStakes && isPlayerOnTrack(nextStakes))
  );
}

// pickedSide: the track that the tram takes from now on, or null. stakes: of this question. nextStakes: of the next one,
// or null. The answer stays the same for the whole round, also when the ride loads in the middle of it.
export default function useBoarding({ pickedSide, stakes, nextStakes }) {
  const [round, setRound] = useState({ pickedSide: null, isBoarding: false });
  if (round.pickedSide !== pickedSide) {
    setRound({
      pickedSide,
      isBoarding: pickedSide !== null && canBoard(stakes, pickedSide, nextStakes),
    });
  }
  return round.isBoarding;
}
