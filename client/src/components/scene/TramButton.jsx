// The tram of the front page is a button: the tram drives off to the right, and the tram of the next city
// comes in from the left and stops in its place, and its backdrop comes with it (drive.js:
// startTramChange). It is the tram of the game from then on (trams.js). With reduced motion it changes at
// once. A press while it drives does nothing.
import { useLayoutEffect, useRef, useState } from "react";
import { announce } from "../../browser/announce.js";
import { startTramChange } from "./drive.js";
import { CAMERA_WAIT_X } from "./geometry.js";
import { loadBackdrop, loadTram } from "./sprites.js";
import { prefersReducedMotion } from "./timing.js";
import { getTramPose, getViewLayout, TRAM_VIEWS } from "./tram-pose.js";
import { getNextTram, getTram, takeNextTram } from "./trams.js";

// The front page shows this panorama tile.
const FRONT_PAGE_TILE = 0;

const CITY_NAMES = {
  istanbul: "Istanbul",
  oslo: "Oslo",
  lisbon: "Lisbon",
  melbourne: "Melbourne",
};

// Loads all that the next tram brings. Returns false when a part of it fails.
async function loadNextTram() {
  const tram = getNextTram();
  const loaded = await Promise.all([loadTram(tram), loadBackdrop(tram, FRONT_PAGE_TILE)]);
  return loaded.every(Boolean);
}

// stageRef: the stage of the scene. onTramChange: gets the name of the new city.
// leavingTram: the city of the tram that drives off, or null.
export function useTramChange(stageRef, onTramChange) {
  const [leavingTram, setLeavingTram] = useState(null);
  const isBusy = useRef(false);

  useLayoutEffect(() => {
    if (!leavingTram) {
      return;
    }
    const animations = startTramChange(stageRef.current);
    Promise.all(animations.map(({ finished }) => finished))
      .then(() => {
        isBusy.current = false;
        setLeavingTram(null);
      })
      // The page went away while it drove.
      .catch(() => {});
    return () => animations.forEach((animation) => animation.cancel());
  }, [leavingTram, stageRef]);

  async function changeTram() {
    if (isBusy.current) {
      return;
    }
    isBusy.current = true;
    const hasLoaded = await loadNextTram();
    // Without its pictures nothing would drive in, so the old tram stays. The page can also be gone.
    if (!hasLoaded || !stageRef.current) {
      isBusy.current = false;
      return;
    }
    const oldTram = getTram();
    const newTram = takeNextTram();
    onTramChange(newTram);
    announce(`A trolley in the colors of ${CITY_NAMES[newTram]}`);
    if (prefersReducedMotion()) {
      isBusy.current = false;
      return;
    }
    setLeavingTram(oldTram);
  }

  return { leavingTram, changeTram };
}

// The place of the waiting tram in the scene, in scene units: how far its sides are from the middle of the
// window, and its top and height on the stage (scene.css: .scene-tram-button).
function getPlace() {
  const { x, y } = getTramPose("top", 0);
  const { imageX, imageY, imageWidth, imageHeight } = getViewLayout(TRAM_VIEWS[0]);
  const left = x + imageX - CAMERA_WAIT_X;
  return {
    "--tram-left": left,
    "--tram-right": left + imageWidth,
    "--tram-top": y + imageY,
    "--tram-height": imageHeight,
  };
}

// The button over the painted tram. The next tram loads when the player comes near the button, so the
// page itself loads nothing more.
export default function TramButton({ onPress }) {
  return (
    <button
      type="button"
      aria-label="Change the trolley"
      className="scene-tram-button"
      style={getPlace()}
      onClick={onPress}
      onPointerEnter={loadNextTram}
      onPointerDown={loadNextTram}
      onFocus={loadNextTram}
    />
  );
}
