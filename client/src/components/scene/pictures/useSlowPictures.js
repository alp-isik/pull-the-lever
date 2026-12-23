// If the scene still waits for pictures that should show by now. On a normal line it looks twice, and that is all.
import { useEffect, useState } from "react";
import { LATE_MS } from "../../../browser/useIsLate.js";
import { findShownPictures, isThere } from "./missingPictures.js";

export const PICTURES_TEXT = "Loading the pictures…";
const LOOK_AGAIN_MS = 500;

// stageRef: the stage of the scene, a new one for each dilemma. Returns true from 2 seconds after it came until its
// pictures are there. There is no limit, because a picture that fails comes again by itself (missingPictures.js).
export default function useSlowPictures(stageRef) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    let missing = [];
    let timer = null;
    function lookAgain() {
      missing = missing.filter((picture) => !isThere(picture));
      setIsSlow(missing.length > 0);
      if (missing.length > 0) {
        timer = setTimeout(lookAgain, LOOK_AGAIN_MS);
      }
    }
    // A picture that the browser has only on its disk takes a moment, so it says something at the second look.
    timer = setTimeout(() => {
      missing = findShownPictures(stageRef.current);
      timer = setTimeout(lookAgain, LOOK_AGAIN_MS);
    }, LATE_MS - LOOK_AGAIN_MS);
    return () => clearTimeout(timer);
  }, [stageRef]);

  return isSlow;
}
