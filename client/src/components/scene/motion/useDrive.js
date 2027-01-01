// The drive after a vote, with its sounds, and the rewind of it (drive.js).
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { animateLeverBack } from "../cast/Lever.jsx";
import { animatePullBack } from "../cast/Player.jsx";
import { animateBlades } from "../land/Tracks.jsx";
import { playDriveSounds, playRewindSound } from "../sound/driveSounds.js";
import { rewindDrive, startDrive } from "./drive.js";
import { prefersReducedMotion } from "./timing.js";

// stageRef: the stage of the scene. pickedSide, stakes, hasPressedRewind, onRewound, isCut: see PaintedScene.jsx.
export default function useDrive({
  stageRef,
  pickedSide,
  stakes,
  hasPressedRewind,
  onRewound,
  isCut,
}) {
  // The drive reads the stakes only when it starts.
  const startDriveNow = useEffectEvent((stage, isOver) =>
    startDrive(stage, pickedSide, stakes, isOver),
  );
  const playSoundsNow = useEffectEvent((motion) => playDriveSounds(pickedSide, stakes, motion));
  const hasRewound = useEffectEvent(() => hasPressedRewind);
  // The drive of this vote, as { animations, stopSounds }, for a rewind.
  const drive = useRef(null);
  // True until the player picks again, when the drive is over as the scene mounts.
  const isDriveOver = useRef(isCut && pickedSide !== null);
  // useLayoutEffect starts the motion before the browser paints, so nothing shows a frame in the wrong place. The
  // cleanup cancels it when the scene goes away. After a failed vote, the lever goes back.
  useLayoutEffect(() => {
    if (!pickedSide) {
      isDriveOver.current = false;
      return;
    }
    const stage = stageRef.current;
    const animations = startDriveNow(stage, isDriveOver.current);
    const stopSounds = isDriveOver.current ? null : playSoundsNow(animations[0]);
    drive.current = { animations, stopSounds };
    return () => {
      animations.forEach((animation) => animation.cancel());
      stopSounds?.();
      // A rewind has put the lever back already.
      if (pickedSide === "bottom" && !hasRewound()) {
        animateLeverBack(stage);
        animatePullBack(stage);
        animateBlades(stage, true);
      }
    };
  }, [pickedSide, stageRef]);

  // The drive runs back, and then the question is open again. With reduced motion it cuts back, and so does a scene
  // that mounts in the middle of a rewind, after a turn of the phone.
  const isRewinding = hasPressedRewind && pickedSide !== null;
  const mustCutBack = useRef(isRewinding);
  const finishRewind = useEffectEvent(() => onRewound());
  useLayoutEffect(() => {
    if (!isRewinding) {
      mustCutBack.current = false;
      return;
    }
    drive.current.stopSounds?.();
    if (mustCutBack.current || prefersReducedMotion()) {
      finishRewind();
      return;
    }
    const stopSound = playRewindSound();
    const rewindMs = rewindDrive(drive.current.animations);
    // A timer, so a missing animation can never keep the player from going on.
    const timer = setTimeout(() => {
      stopSound(rewindMs / 1000);
      finishRewind();
    }, rewindMs);
    return () => {
      clearTimeout(timer);
      stopSound();
    };
  }, [isRewinding]);
}
