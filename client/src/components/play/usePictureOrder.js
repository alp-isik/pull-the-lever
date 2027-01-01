// The order in which the pictures of the first scene load: first the ones that show, and then the
// hidden ones, such as the other faces of the dolls. All at once, the hidden ones would hold up the
// tram and the tracks on a slow line. Until the hidden ones are there, no doll may change and the
// tram waits, or a doll would be gone for a moment.
import { useEffect, useState } from "react";
import { waitForSprites } from "../scene/sprites.js";

// A promise, with the function that resolves it.
function createSignal() {
  const signal = {};
  signal.promise = new Promise((resolve) => {
    signal.resolve = resolve;
  });
  return signal;
}

// isSceneShown: the scene is on the page. isInUse: the player points at an answer or has picked one,
// so the hidden pictures load at once.
// Returns mayLoadHidden, isReady (every picture is there, and it stays true for the next dilemmas),
// and whenReady, a promise of the time when that was, as performance.now().
export default function usePictureOrder(isSceneShown, isInUse) {
  // "shown", "hidden" or "ready": which pictures load now.
  const [step, setStep] = useState("shown");
  const [readySignal] = useState(createSignal);
  if (step === "shown" && isInUse) {
    setStep("hidden");
  }

  useEffect(() => {
    if (step === "ready") {
      readySignal.resolve(performance.now());
      return;
    }
    if (!isSceneShown) {
      return;
    }
    let isOver = false;
    waitForSprites().then(() => {
      if (!isOver) {
        setStep(step === "shown" ? "hidden" : "ready");
      }
    });
    return () => {
      isOver = true;
    };
  }, [step, isSceneShown, readySignal]);

  return {
    mayLoadHidden: step !== "shown",
    isReady: step === "ready",
    whenReady: readySignal.promise,
  };
}
