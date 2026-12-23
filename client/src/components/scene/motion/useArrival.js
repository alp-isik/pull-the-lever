// The way from the round before to this question, once when the scene mounts. When the player got on the tram after the
// vote (ride/useBoarding.js), he rides along and gets out here (ride/playAlong.js), and any press makes him hurry. Without
// him the tram drives on alone (drive.js: startArrival).
import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { getLoadedRide, loadRide } from "../ride/loadRide.js";
import { playArrivalSounds } from "../sound/sceneSounds.js";
import { getArrivalSeconds, startArrival } from "./drive.js";
import { prefersReducedMotion } from "./timing.js";

// The parts of the ride that the scene shows, with his way to the lever (rideOn), or null.
function getRide(roundBefore) {
  const ride = getLoadedRide();
  if (!ride || !roundBefore.isRiding || prefersReducedMotion()) {
    return null;
  }
  const rideOn = ride.getRideAlong(getArrivalSeconds(roundBefore) * 1000);
  return { ...ride, rideOn, runs: { back: rideOn.run } };
}

// Calls hurry at a press anywhere. Not at the second click of a double click, and not for a key that is held. In the
// capture phase, so the click that brought the player here is not one of them.
function watchPresses(hurry) {
  const onClick = ({ detail }) => detail < 2 && hurry();
  const onKeyDown = ({ repeat }) => !repeat && hurry();
  window.addEventListener("click", onClick, true);
  window.addEventListener("keydown", onKeyDown, true);
  return () => {
    window.removeEventListener("click", onClick, true);
    window.removeEventListener("keydown", onKeyDown, true);
  };
}

// stageRef: the stage of the scene. roundBefore: { stakes, pickedSide, tram, isRiding }, or null when there is none.
// isCut: the tram is there already (PaintedScene.jsx). hasLever: the player stands next to the tracks in this question.
// isInUse: the player points at an answer or has picked one, so the ride can load.
// onArrived: runs when everybody is in place.
// Returns:
// - rider: the parts of ride/ride.js until the player is at the lever, or null.
// - nextRide: the same parts when they have loaded for the ride of this question, or null.
// - seconds: how long the tram drives on without him, 0 when it does not.
export default function useArrival({ stageRef, roundBefore, isCut, hasLever, isInUse, onArrived }) {
  const [ride] = useState(() => (roundBefore && !isCut && hasLever ? getRide(roundBefore) : null));
  const [isRiding, setIsRiding] = useState(ride !== null);
  const [nextRide, setNextRide] = useState(getLoadedRide);
  const seconds = roundBefore && !isCut && !ride ? getArrivalSeconds(roundBefore) : 0;
  const tellArrived = useEffectEvent(() => onArrived?.());

  const rideAlong = useEffectEvent(() => {
    const { finished, hurry, stop, clear } = ride.playRideAlong(
      stageRef.current,
      roundBefore,
      ride.rideOn,
      getArrivalSeconds(roundBefore) * 1000,
    );
    const stopWatching = watchPresses(hurry);
    finished.then((isBack) => {
      stopWatching();
      if (!isBack) {
        return;
      }
      // At once, so he stands at the lever in the frame in which the ride ends.
      flushSync(() => {
        setIsRiding(false);
        tellArrived();
      });
      clear();
    });
    return () => {
      stopWatching();
      stop();
    };
  });

  const driveAlone = useEffectEvent(() => {
    const animations = startArrival(stageRef.current, roundBefore, isCut);
    const stopSounds = isCut ? null : playArrivalSounds(roundBefore, animations[0]);
    // A timer, so a missing animation can never keep the player from going on.
    const timer = setTimeout(() => tellArrived(), seconds * 1000);
    return () => {
      clearTimeout(timer);
      animations.forEach((animation) => animation.cancel());
      stopSounds?.();
    };
  });

  // useLayoutEffect starts each motion before the browser paints, so nothing shows a frame in the wrong place.
  useLayoutEffect(() => {
    if (roundBefore) {
      return ride ? rideAlong() : driveAlone();
    }
  }, [roundBefore, ride]);

  const canRide = hasLever && !prefersReducedMotion();
  const mustLoadRide = canRide && isInUse;
  useEffect(() => {
    if (!mustLoadRide) {
      return;
    }
    let isOver = false;
    loadRide().then((code) => {
      if (!isOver) {
        setNextRide(code);
      }
    });
    return () => {
      isOver = true;
    };
  }, [mustLoadRide]);

  return {
    rider: isRiding ? ride : null,
    nextRide: canRide && !isRiding ? nextRide : null,
    seconds,
  };
}
