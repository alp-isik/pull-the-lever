// The order in which the pictures of the first scene load: first the ones that show, then the hidden ones
// that can show before a hit, such as the scared faces of the dolls. All at once, the hidden ones would hold
// up the tram and the tracks on a slow line. The ones that show only after a hit, such as the dead dolls, wait
// until the player points at an answer, so a visit that stops there is lighter. Until the pictures are there,
// no doll may change and the tram waits, or a doll would be gone for a moment.
import { useEffect, useState } from "react";
import { waitForSprites } from "../scene/pictures/sprites.js";

// A promise, with the function that resolves it.
function createSignal() {
  const signal = {};
  signal.promise = new Promise((resolve) => {
    signal.resolve = resolve;
  });
  return signal;
}

// isSceneShown: the scene is on the page. isInUse: the player points at an answer or has picked one.
// Returns:
// - picturesToLoad: "shown", "before a hit" or "all" (sprites.js: PicturesToLoad).
// - canDollsReact: the pictures from before a hit are there. isReady: all are. Both stay true for the next
//   dilemmas, which load all their pictures at once.
// - whenReady: a promise of the time when isReady came, as performance.now().
export default function usePictureOrder(isSceneShown, isInUse) {
  const [picturesToLoad, setPicturesToLoad] = useState("shown");
  // The last of these steps that is there, or null.
  const [loaded, setLoaded] = useState(null);
  const [readySignal] = useState(createSignal);
  const isReady = loaded === "all";
  if (isInUse && picturesToLoad !== "all") {
    setPicturesToLoad("all");
  } else if (picturesToLoad === "shown" && loaded === "shown") {
    setPicturesToLoad("before a hit");
  }

  useEffect(() => {
    if (!isSceneShown) {
      return;
    }
    let isOver = false;
    waitForSprites().then(() => {
      if (!isOver) {
        setLoaded(picturesToLoad);
      }
    });
    return () => {
      isOver = true;
    };
  }, [picturesToLoad, isSceneShown]);

  useEffect(() => {
    if (isReady) {
      readySignal.resolve(performance.now());
    }
  }, [isReady, readySignal]);

  return {
    picturesToLoad,
    canDollsReact: loaded === "before a hit" || isReady,
    isReady,
    whenReady: readySignal.promise,
  };
}
