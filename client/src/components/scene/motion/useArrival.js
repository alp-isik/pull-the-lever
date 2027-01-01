// The way from the round before to this question, once when the scene mounts: the tram drives on (drive.js: startArrival).
import { useEffectEvent, useLayoutEffect } from "react";
import { playArrivalSounds } from "../sound/driveSounds.js";
import { getArrivalSeconds, startArrival } from "./drive.js";

// stageRef: the stage of the scene. previousRound: { stakes, pickedSide, tram }, or null when there is none.
// isCut: the tram is there already (PaintedScene.jsx). onArrived: runs when it is there.
// Returns how long it takes, in seconds.
export default function useArrival({ stageRef, previousRound, isCut, onArrived }) {
  const seconds = previousRound && !isCut ? getArrivalSeconds(previousRound) : 0;
  const driveOn = useEffectEvent(() => {
    const animations = startArrival(stageRef.current, previousRound, isCut);
    const stopSounds = isCut ? null : playArrivalSounds(previousRound, animations[0]);
    // A timer, so a missing animation can never keep the player from going on.
    const timer = setTimeout(() => onArrived?.(), seconds * 1000);
    return () => {
      clearTimeout(timer);
      animations.forEach((animation) => animation.cancel());
      stopSounds?.();
    };
  });
  // useLayoutEffect starts the motion before the browser paints, so nothing shows a frame in the wrong place.
  useLayoutEffect(() => {
    if (previousRound) {
      return driveOn();
    }
  }, [previousRound]);
  return seconds;
}
