// The way from the round before to this question, once when the scene mounts. The player catches the tram and rides
// along (ride/rideOnPlan.js), and any press makes him hurry. Without him the tram drives on alone (drive.js:
// startArrival): when "You" stand on the track in one of the two questions, after a derail, with reduced motion, and when
// the ride has not loaded yet.
import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { getRoundEnd } from "../cast/lineup.js";
import { getLoadedRide, loadRide } from "../ride/loadRide.js";
import { playArrivalSounds } from "../sound/sceneSounds.js";
import { getStaging } from "../useStaging.js";
import { getArrivalSeconds, getRideRoute, startArrival } from "./drive.js";
import { getDriveSeconds, prefersReducedMotion } from "./timing.js";

// True when the player stood next to the tracks in the round before, and the tram still drives.
function canCatchTram(roundBefore) {
  const { lineups, isCrashed } = getRoundEnd(roundBefore);
  return lineups.bottom.place !== "lever" && !isCrashed && !prefersReducedMotion();
}

// The parts of the ride that the scene shows, with the runs of this one, or null.
function getRide(roundBefore) {
  const ride = getLoadedRide();
  if (!ride || !canCatchTram(roundBefore)) {
    return null;
  }
  const { pickedSide } = roundBefore;
  const driveMs = getDriveSeconds(getRideRoute(pickedSide)) * 1000;
  return { ...ride, runs: ride.getRideOn(getStaging(), pickedSide, driveMs) };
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

// stageRef: the stage of the scene. roundBefore: { stakes, pickedSide, tram }, or null when there is none. isCut: the
// tram is there already (PaintedScene.jsx). hasLever: the player stands next to the tracks in this question.
// hasPicked: the drive after the vote is on, so the ride to the next question can load.
// onArrived: runs when everybody is in place.
// Returns:
// - rider: the parts of ride/ride.js while the player is away, or null.
// - hasRidden: he left the lever of the round before with the tram.
// - nextRide: the same parts when the ride to the next question has loaded, or null.
// - seconds: how long the tram drives on without him, 0 when it does not.
export default function useArrival({
  stageRef,
  roundBefore,
  isCut,
  hasLever,
  hasPicked,
  onArrived,
}) {
  const [ride] = useState(() => (roundBefore && !isCut && hasLever ? getRide(roundBefore) : null));
  const [isRiding, setIsRiding] = useState(ride !== null);
  const [nextRide, setNextRide] = useState(null);
  const seconds = roundBefore && !isCut && !ride ? getArrivalSeconds(roundBefore) : 0;
  const tellArrived = useEffectEvent(() => onArrived?.());

  const rideAlong = useEffectEvent(() => {
    const { finished, hurry, stop, clear } = ride.playRideOn(
      stageRef.current,
      roundBefore,
      ride.runs,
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

  const canRideNext = hasPicked && hasLever && !prefersReducedMotion();
  useEffect(() => {
    if (!canRideNext) {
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
  }, [canRideNext]);

  return {
    rider: isRiding ? ride : null,
    hasRidden: ride !== null,
    nextRide: canRideNext ? nextRide : null,
    seconds,
  };
}
