// The wait for the pictures of a scene that should show by now: when it can come in sight, and if it takes long.
import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { announce } from "../../../browser/announce.js";
import { LATE_MS } from "../../../browser/useLateText.js";
import { PICTURES_LIMIT_MS } from "./loading.js";
import { findShownPictures, isThere } from "./missingPictures.js";

export const PICTURES_TEXT = "Loading the pictures…";
const LOOK_AGAIN_MS = 50;
// A scene that is in sight already looks for its pictures only now, because the search would hold up its first frames.
const LATE_LOOK_MS = LATE_MS - 500;

// sceneRef: the scene, a new one for each dilemma. isWhole: it is in sight already. If not, onWhole runs when every
// picture is there, or after the limit. When the browser has them already, that is before it draws the page.
// Returns true from 2 seconds after the scene came until its pictures are there. That has no limit, because a picture
// that fails comes again by itself (missingPictures.js).
export default function usePictureWait(sceneRef, isWhole, onWhole) {
  const [isSlow, setIsSlow] = useState(false);

  const startWait = useEffectEvent(() => {
    const startTime = performance.now();
    let missing = null;
    let isInSight = isWhole;
    let timer = null;
    function look() {
      missing ??= findShownPictures(sceneRef.current);
      missing = missing.filter((picture) => !isThere(picture));
      const waitedMs = performance.now() - startTime;
      if (!isInSight && (missing.length === 0 || waitedMs >= PICTURES_LIMIT_MS)) {
        isInSight = true;
        onWhole();
      }
      setIsSlow(missing.length > 0 && waitedMs >= LATE_MS);
      if (missing.length > 0) {
        timer = setTimeout(look, LOOK_AGAIN_MS);
      }
    }
    if (isInSight) {
      timer = setTimeout(look, LATE_LOOK_MS);
    } else {
      look();
    }
    return () => clearTimeout(timer);
  });
  useLayoutEffect(() => startWait(), []);

  useEffect(() => {
    if (isSlow) {
      announce(PICTURES_TEXT);
    }
  }, [isSlow]);

  return isSlow;
}
