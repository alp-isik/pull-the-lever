// The order in which the pictures of the first scene load: first the ones that show, then the hidden ones
// that can show before a hit, such as the scared faces of the dolls. All at once, the hidden ones would hold
// up the tram and the tracks on a slow line. The ones that show only after a hit, such as the dead dolls, wait
// until the player points at an answer, so a visit that stops there is lighter. Until the pictures are there,
// no doll may change and the tram waits, or a doll would be gone for a moment. The scene itself comes in sight when all
// that shows is there.
import { useEffect, useState } from "react";
import { waitForSprites } from "../scene/pictures/loading.js";
import { hasMissingPictures } from "../scene/pictures/missingPictures.js";

// hasScene: false on the end screen, where no picture of a scene loads. isInUse: the player points at an answer or has
// picked one.
// Returns:
// - picturesToLoad: "shown", "before a hit" or "all" (sprites.js: PicturesToLoad).
// - areFacesReady: the pictures from before a hit are there. arePicturesReady: all are. Both stay true for
//   the next dilemmas, which load all their pictures at once.
// - isSceneWhole: the first scene is in sight. showScene(): for the scene, when its pictures are there. It stays true, so
//   the next dilemmas show at once.
// - askAgain(): for a vote. When pictures are missing, they load once more, and arePicturesReady is false until
//   then.
export default function usePictureOrder(hasScene, isInUse) {
  const [picturesToLoad, setPicturesToLoad] = useState("shown");
  // The last of these steps that is there, or null.
  const [loaded, setLoaded] = useState(null);
  const [isSceneWhole, setIsSceneWhole] = useState(false);
  const arePicturesReady = isSceneWhole && loaded === "all";
  const [tries, setTries] = useState(0);
  // Set during the draw and not in an effect: React then draws again at once, before the old step is on the screen.
  if (isInUse && picturesToLoad !== "all") {
    setPicturesToLoad("all");
  } else if (picturesToLoad === "shown" && loaded === "shown") {
    setPicturesToLoad("before a hit");
  }

  useEffect(() => {
    if (!hasScene) {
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
  }, [hasScene, picturesToLoad, tries]);

  function askAgain() {
    if (arePicturesReady && hasMissingPictures()) {
      setLoaded("before a hit");
      setTries((count) => count + 1);
    }
  }

  return {
    picturesToLoad,
    areFacesReady: isSceneWhole && (loaded === "before a hit" || loaded === "all"),
    arePicturesReady,
    askAgain,
    isSceneWhole,
    showScene: () => setIsSceneWhole(true),
  };
}
