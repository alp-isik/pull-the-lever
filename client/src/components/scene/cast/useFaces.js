// How the people of a round look before the hit, and the voices that go with it (sceneSounds.js): calm, in
// fear while the player points at their answer, breathing out after that, with the eyes on the player who runs
// away to the tram, and with the eyes on the tram from the vote on. From the hit on, drive.js changes the faces.
import { useEffectEvent, useLayoutEffect, useState } from "react";
import { forgetVoices, relievePeople, scarePeople } from "../sound/sceneSounds.js";

// act: what the people do before the vote (acts.js), or null. atRiskSide: the side that the player points at, or
// null. waitingSide: the picked side while the tram can not go yet, or null. pickedSide: null until it goes.
// isRiderGone: the player is on a ride (ride/). lineups: of both tracks (lineup.js).
// Returns functions of a side: getFace: the face now. getFirstFace: the one at the start of the round.
// isPleading: somebody begs or shouts there and is not in danger now.
export default function useFaces({
  act,
  atRiskSide,
  waitingSide,
  pickedSide,
  isRiderGone,
  lineups,
}) {
  // The dolls in danger: on the track the player points at, and after the vote on the picked one.
  const endangeredSide = pickedSide ?? waitingSide ?? atRiskSide;
  // After the player points away from the answers, the dolls there stay in fear until their "phew" is
  // heard, and then breathe out with it (sceneSounds.js). With no "phew" they are just calm again. As
  // { side, face }, or null. While the player points, and after the vote, nobody breathes out.
  const [afterLeave, setAfterLeave] = useState(null);
  if (endangeredSide && afterLeave) {
    setAfterLeave(null);
  }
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
    if (side === endangeredSide) {
      return "scared";
    }
    if (isRiderGone) {
      return "looking";
    }
    return side === afterLeave?.side ? afterLeave.face : "calm";
  };
  const isPleading = (side) => isActing(side) && side !== endangeredSide;

  // The voices go with the faces. A layout effect too, so at a vote the relief of the cleanup comes
  // first, and the drive sounds take it back. The faces change in the same frame, before the browser
  // paints.
  const scareNow = useEffectEvent(() =>
    scarePeople(
      atRiskSide,
      lineups[atRiskSide].items.flatMap(({ voice }) => voice ?? []),
      !isActing(atRiskSide),
    ),
  );
  useLayoutEffect(() => {
    if (!atRiskSide) {
      return;
    }
    scareNow();
    return () => {
      setAfterLeave({ side: atRiskSide, face: "scared" });
      relievePeople((relievedSide) =>
        setAfterLeave(relievedSide && { side: relievedSide, face: "relieved" }),
      );
    };
  }, [atRiskSide]);
  // The people of an early vote wait in silence: no fright that comes late, and no relief.
  useLayoutEffect(() => {
    if (waitingSide) {
      forgetVoices();
    }
  }, [waitingSide]);

  return { getFace, getFirstFace, isPleading };
}
