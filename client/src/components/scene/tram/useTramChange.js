// The change of the waiting tram after a press on the button in the header (RideButton.jsx): the player runs to
// it, gets in and waves, and the tram backs out to the left with him. The tram of the next city rolls in from
// there, and he gets out and runs back to the lever (ride/). While no tram is in sight, the backdrop starts to
// change too (Backdrop.jsx). It is the tram of the game from then on (trams.js). With reduced motion it changes
// at once, and the player never leaves.
// A press during the ride makes the rest of it go at double speed.
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { announce } from "../../../browser/announce.js";
import { LATE_MS } from "../../../browser/useIsLate.js";
import { prefersReducedMotion } from "../motion/timing.js";
import { loadBackdrop, loadTram, preloadTram, waitForSprites } from "../pictures/loading.js";
import { loadRide } from "../ride/loadRide.js";
import { getStaging } from "../useStaging.js";
import { offerRide } from "./rideControl.js";
import { getNextTram, takeNextTram } from "./trams.js";

const CITY_NAMES = {
  istanbul: "Istanbul",
  oslo: "Oslo",
  lisbon: "Lisbon",
  melbourne: "Melbourne",
  countryside: "the countryside",
};

// What the page says when a press gets no ride yet. FAILED_TEXT goes away by itself.
const LATE_TEXT = "The next trolley is late…";
const FAILED_TEXT = "No trolley now. Try again.";
const FAILED_STAY_MS = 5000;

// stageRef: the stage of the scene. tile: its panorama tile, from 0. tramBefore: the tram of the tile before
// it, or null. hasRider: the player stands next to the tracks, and rides along. onTramChange: gets the name of
// the new city, or null while the tram can not change. onRide: gets { hasRider, place, hurry } when the ride starts,
// and null when the player is back. place: the city in words, such as "Oslo".
// Returns:
// - rideParts: the parts of ride/ride.js that the scene shows, from the press until the player is back at the lever
//   and the pictures for the next drive are there. null before and after that.
// - waitText: why a press gets no ride yet, or null.
export default function useTramChange({
  stageRef,
  tile,
  tramBefore,
  hasRider,
  onTramChange,
  onRide,
}) {
  const isBusy = useRef(false);
  // True from a press on the button until the next tram has loaded. An answer ends it, so what still loads then
  // never starts a ride later.
  const isWaiting = useRef(false);
  const lateTimer = useRef(null);
  // The loaded part of the app with the ride (ride/ride.js), or null.
  const rideCode = useRef(null);
  // The ride that plays now (playRide.js), or null.
  const ride = useRef(null);
  const [rideParts, setRideParts] = useState(null);
  const [waitText, setWaitText] = useState(null);

  // The scene can go away in the middle of the ride.
  useEffect(() => () => ride.current?.stop(), []);

  useEffect(() => {
    if (waitText !== FAILED_TEXT) {
      return;
    }
    const timer = setTimeout(() => setWaitText(null), FAILED_STAY_MS);
    return () => clearTimeout(timer);
  }, [waitText]);

  async function loadRideCode() {
    rideCode.current = await loadRide(hasRider);
    return rideCode.current !== null;
  }

  // What the next tram brings into sight. Gives false when a part of it fails.
  async function loadNextTram() {
    const tram = getNextTram();
    const loaded = await Promise.all([
      loadTram(tram),
      loadBackdrop(tram, tile, tramBefore),
      prefersReducedMotion() || loadRideCode(),
    ]);
    return loaded.every(Boolean);
  }

  function startWaiting() {
    isWaiting.current = true;
    setWaitText(null);
    lateTimer.current = setTimeout(() => setWaitText(LATE_TEXT), LATE_MS);
  }

  function stopWaiting() {
    isWaiting.current = false;
    clearTimeout(lateTimer.current);
    setWaitText(null);
  }

  async function changeTram() {
    const hasLoaded = await loadNextTram();
    // The player has picked an answer in the meantime, or has left.
    if (!isWaiting.current) {
      return;
    }
    stopWaiting();
    // Without its pictures nothing would drive in, so the old tram stays.
    if (!hasLoaded) {
      setWaitText(FAILED_TEXT);
      return;
    }
    const newTram = takeNextTram();
    announce(`A trolley in the colors of ${CITY_NAMES[newTram]}`);
    if (prefersReducedMotion() || !rideCode.current) {
      onTramChange(newTram);
      return;
    }
    // With no wait since the check of isWaiting: an answer in between would start a drive too.
    await rideTo(newTram, rideCode.current);
  }

  async function rideTo(newTram, { playRide, getRuns, ...parts }) {
    // At once, so the motion finds the pictures of the player, and no answer counts any more.
    flushSync(() => {
      setRideParts({ ...parts, runs: getRuns(getStaging().player) });
      onRide?.({ hasRider, place: CITY_NAMES[newTram], hurry: () => ride.current?.hurry() });
    });
    preloadTram(newTram);
    let whenLoaded;
    ride.current = playRide(stageRef.current, {
      hasRider,
      changePicture: () => {
        // At once, so the next frame never shows the old colors on the way in.
        flushSync(() => onTramChange(newTram));
        whenLoaded = waitForSprites();
      },
    });
    const isBack = await ride.current.finished;
    if (!isBack) {
      // The scene is gone. When the phone was turned, the scene that took its place shows the end of the ride.
      onTramChange(newTram);
      onRide?.(null);
      return;
    }
    await whenLoaded;
    flushSync(() => {
      setRideParts(null);
      onRide?.(null);
    });
    ride.current.clear();
    ride.current = null;
  }

  async function pressTram() {
    if (ride.current) {
      ride.current.hurry();
      return;
    }
    if (!isWaiting.current) {
      startWaiting();
    }
    // The tram of an earlier press still loads. This press waits for it now.
    if (isBusy.current) {
      return;
    }
    isBusy.current = true;
    await changeTram();
    isBusy.current = false;
  }

  // A layout effect, so an answer turns the button off at once.
  const canChange = onTramChange !== null;
  const pressNow = useEffectEvent(pressTram);
  const loadNow = useEffectEvent(loadNextTram);
  const stopWaitingNow = useEffectEvent(stopWaiting);
  useLayoutEffect(() => {
    if (!canChange) {
      return;
    }
    const takeBack = offerRide({ press: () => pressNow(), load: () => loadNow() });
    return () => {
      takeBack();
      stopWaitingNow();
    };
  }, [canChange]);

  return { rideParts, waitText };
}
