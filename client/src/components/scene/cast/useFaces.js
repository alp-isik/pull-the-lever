// How the people of a round look before the hit, and the voices that go with it (peopleSounds.js): calm, in
// fear while the player points at their answer, and with the eyes on the tram from the vote on. From the hit on,
// drive.js changes the faces.
import { useEffectEvent, useLayoutEffect } from "react";
import { scarePeople } from "../sound/peopleSounds.js";

// act: what the people do before the vote (acts.js), or null. atRiskSide: the side that the player points at, or
// null. waitingSide: the picked side while the tram can not go yet, or null. pickedSide: null until it goes.
// lineups: of both tracks (lineup.js).
// Returns functions of a side: getFace: the face now. getFirstFace: the one at the start of the round.
// isPleading: somebody begs or shouts there and is not in danger now.
export default function useFaces({ act, atRiskSide, waitingSide, pickedSide, lineups }) {
  // The dolls in danger: on the track the player points at, and after the vote on the picked one.
  const endangeredSide = pickedSide ?? waitingSide ?? atRiskSide;
  // Somebody who begs or shouts does it until the vote: pointing only makes them wriggle more.
  const isActing = (side) => act !== null && act.sides.includes(side);
  const getFirstFace = (side) => (isActing(side) ? act.face : "calm");
  const getFace = (side) => {
    if (side === pickedSide) {
      return "watching";
    }
    if (isActing(side)) {
      return act.face;
    }
    return side === endangeredSide ? "scared" : "calm";
  };
  const isPleading = (side) => isActing(side) && side !== endangeredSide;

  // The voices go with the faces: a layout effect runs in the same frame, before the browser paints.
  const scareNow = useEffectEvent(() =>
    scarePeople(lineups[atRiskSide].items.flatMap(({ voice }) => voice ?? [])),
  );
  useLayoutEffect(() => {
    if (atRiskSide) {
      return scareNow();
    }
  }, [atRiskSide]);

  return { getFace, getFirstFace, isPleading };
}
