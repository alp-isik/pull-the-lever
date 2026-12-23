// The order in which the pictures of the first scene load: first the ones that show, then the hidden ones
// that can show before a hit, such as the scared faces of the dolls. All at once, the hidden ones would hold
// up the tram and the tracks on a slow line. The ones that show only after a hit, such as the dead dolls, wait
// until the player points at an answer, so a visit that stops there is lighter. Until the pictures are there,
// no doll may change and the tram waits, or a doll would be gone for a moment. The ride of the player (scene/ride/) loads
// with the last ones.
import { useEffect, useState } from "react";
import { waitForSprites } from "../scene/pictures/loading.js";
import { prefersReducedMotion } from "../scene/motion/timing.js";
import { hasMissingPictures } from "../scene/pictures/missingPictures.js";
import { loadRide } from "../scene/ride/loadRide.js";

// The tram does not wait longer for the ride: without it, the player stays at the lever.
const RIDE_LIMIT_MS = 2500;

function waitForRide() {
  if (prefersReducedMotion()) {
    return;
  }
  const limit = new Promise((resolve) => setTimeout(resolve, RIDE_LIMIT_MS));
  return Promise.race([loadRide(), limit]);
}

// isSceneShown: the scene is on the page. isInUse: the player points at an answer or has picked one.
// Returns:
// - picturesToLoad: "shown", "before a hit" or "all" (sprites.js: PicturesToLoad).
// - canDollsReact: the pictures from before a hit are there. isReady: all are. Both stay true for the next
//   dilemmas, which load all their pictures at once.
// - askAgain(): for a vote. When pictures are missing, they load once more, and isReady is false until then.
export default function usePictureOrder(isSceneShown, isInUse) {
  const [picturesToLoad, setPicturesToLoad] = useState("shown");
  // The last of these steps that is there, or null.
  const [loaded, setLoaded] = useState(null);
  const isReady = loaded === "all";
  const [tries, setTries] = useState(0);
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
    const loadings = [waitForSprites(), picturesToLoad === "all" && waitForRide()];
    Promise.all(loadings).then(() => {
      if (!isOver) {
        setLoaded(picturesToLoad);
      }
    });
    return () => {
      isOver = true;
    };
  }, [picturesToLoad, isSceneShown, tries]);

  function askAgain() {
    if (isReady && hasMissingPictures()) {
      setLoaded("before a hit");
      setTries((count) => count + 1);
    }
  }

  return {
    picturesToLoad,
    canDollsReact: loaded === "before a hit" || isReady,
    isReady,
    askAgain,
  };
}
