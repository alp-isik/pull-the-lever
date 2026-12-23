// For a scene that shows all at once, when its pictures are there.
import { useLayoutEffect, useState } from "react";
import { findShownPictures, isThere } from "./missingPictures.js";

const LOOK_AGAIN_MS = 50;

// partRef: the part of the page with the pictures. isInPage: the scene is in it. Returns true from the moment that
// every picture that should show has loaded. When the browser has them already, that is before it draws the page. There is
// no limit, because a picture that fails comes again by itself (missingPictures.js).
export default function useArePicturesThere(partRef, isInPage) {
  const [areThere, setAreThere] = useState(false);

  useLayoutEffect(() => {
    if (!isInPage) {
      return;
    }
    let missing = findShownPictures(partRef.current);
    let timer = null;
    function look() {
      missing = missing.filter((picture) => !isThere(picture));
      if (missing.length === 0) {
        setAreThere(true);
      } else {
        timer = setTimeout(look, LOOK_AGAIN_MS);
      }
    }
    look();
    return () => clearTimeout(timer);
  }, [partRef, isInPage]);

  return areThere;
}
