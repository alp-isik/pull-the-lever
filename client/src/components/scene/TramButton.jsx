// The waiting tram is a button, on the front page and on every question before the vote: the tram backs out to
// the left, and the tram of the next city rolls in from there and stops in its place (drive.js:
// playTramChange). While none is in sight, the backdrop starts to change too (Backdrop.jsx). It is the tram
// of the game from then on (trams.js). With reduced motion it changes at once. A press while it drives does
// nothing.
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { announce } from "../../browser/announce.js";
import { playTramChange } from "./drive.js";
import { CAMERA_WAIT_X } from "./geometry.js";
import { loadBackdrop, loadTram, waitForSprites } from "./sprites.js";
import { prefersReducedMotion } from "./timing.js";
import { getTramPose, getViewLayout, TRAM_VIEWS } from "./tram-pose.js";
import { getNextTram, takeNextTram } from "./trams.js";

const CITY_NAMES = {
  istanbul: "Istanbul",
  oslo: "Oslo",
  lisbon: "Lisbon",
  melbourne: "Melbourne",
  countryside: "the countryside",
};

// stageRef: the stage of the scene. tile: its panorama tile, from 0. tramBefore: the tram of the tile before
// it, or null. onTramChange: gets the name of the new city. onChangeStart: gets a promise of the time when the
// new tram is there, as performance.now(), or null.
// Returns:
// - isChanging: a tram drives out or in, or the new one still loads the pictures for its next drive.
// - loadNextTram: loads what the next tram brings into sight. It gives false when a part of it fails.
// - pressTram: changes the tram. It gets the button.
export function useTramChange({ stageRef, tile, tramBefore, onTramChange, onChangeStart }) {
  const isBusy = useRef(false);
  const [isChanging, setIsChanging] = useState(false);

  async function loadNextTram() {
    const tram = getNextTram();
    const loaded = await Promise.all([loadTram(tram), loadBackdrop(tram, tile, tramBefore)]);
    return loaded.every(Boolean);
  }

  async function changeTram(button) {
    const hasLoaded = await loadNextTram();
    // Without its pictures nothing would drive in, so the old tram stays. The button is gone when the player
    // has picked an answer in the meantime, or has left: then the old tram stays too.
    if (!hasLoaded || !button.isConnected) {
      return;
    }
    const newTram = takeNextTram();
    announce(`A trolley in the colors of ${CITY_NAMES[newTram]}`);
    const whenThere = driveNewTram(newTram);
    onChangeStart?.(whenThere);
    // At once, so an answer right after it knows that it has to wait.
    flushSync(() => setIsChanging(true));
    await whenThere;
    setIsChanging(false);
  }

  // Returns the time when the new tram is in its place, with the pictures for its next drive.
  async function driveNewTram(newTram) {
    let whenLoaded;
    const changePicture = () => {
      // At once, so the next frame never shows the old colors on the way in.
      flushSync(() => onTramChange(newTram));
      whenLoaded = waitForSprites();
    };
    if (prefersReducedMotion()) {
      changePicture();
    } else {
      await playTramChange(stageRef.current, changePicture);
    }
    await whenLoaded;
    return performance.now();
  }

  async function pressTram(button) {
    if (isBusy.current) {
      return;
    }
    isBusy.current = true;
    await changeTram(button);
    isBusy.current = false;
  }

  return { isChanging, loadNextTram, pressTram };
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

// The button over the painted tram. onPress: gets the button. onComeNear: the next tram loads when the player
// comes near the button, so the page itself loads nothing more.
export default function TramButton({ onPress, onComeNear }) {
  return (
    <button
      type="button"
      aria-label="Change the trolley"
      className="scene-tram-button"
      style={getPlace()}
      onClick={(event) => onPress(event.currentTarget)}
      onPointerEnter={onComeNear}
      onPointerDown={onComeNear}
      onFocus={onComeNear}
    />
  );
}
