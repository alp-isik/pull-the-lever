// The change to the next city and its tram after a press on the button in the header (TramButton.jsx): their pictures
// load, and then both fade in (PaintedScene.jsx). It is the tram of the game from then on (trams.js).
import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { announce } from "../../../browser/announce.js";
import useLateText from "../../../browser/useLateText.js";
import { loadBackdrop, loadTram } from "../pictures/loading.js";
import { PICTURES_TEXT } from "../pictures/usePictureWait.js";
import { offerTramChange } from "./tramControl.js";
import { getNextTram, keepTram, PLACES } from "./trams.js";

const FAILED_TEXT = "Couldn't load the next city.";

// tram: the one of now. isFading: it still fades in. tile: the panorama tile of the scene, from 0. tramBefore: the tram
// of the tile before it, or null. onTramChange: gets the name of the new city, or null while the tram can not change.
// onTramPress: runs at each press. Returns a text when the pictures take long or do not come, or null.
export default function useTramChange({
  tram,
  isFading,
  tile,
  tramBefore,
  onTramChange,
  onTramPress,
}) {
  // The city that the last press asked for, until its pictures are there. An answer ends the wait.
  const [nextTram, setNextTram] = useState(null);
  // The pictures of the last press did not come, until the next press or an answer.
  const [hasFailed, setHasFailed] = useState(false);
  const canChange = onTramChange !== null;
  if ((nextTram || hasFailed) && !canChange) {
    setNextTram(null);
    setHasFailed(false);
  }

  async function load(city) {
    const loaded = await Promise.all([loadTram(city), loadBackdrop(city, tile, tramBefore)]);
    return loaded.every(Boolean);
  }

  const loadNext = useEffectEvent(load);
  const showNext = useEffectEvent((hasLoaded) => {
    setNextTram(null);
    // Without its pictures the old one stays, and the player can press again.
    if (!hasLoaded) {
      setHasFailed(true);
      announce(FAILED_TEXT, true);
      return;
    }
    keepTram(nextTram);
    announce(PLACES[nextTram].name);
    onTramChange(nextTram);
  });
  useEffect(() => {
    if (!nextTram || isFading) {
      return;
    }
    let isOver = false;
    loadNext(nextTram).then((hasLoaded) => {
      if (!isOver) {
        showNext(hasLoaded);
      }
    });
    return () => {
      isOver = true;
    };
  }, [nextTram, isFading]);

  // A layout effect, so an answer turns the button off at once.
  const pressNow = useEffectEvent(() => {
    setNextTram((asked) => getNextTram(asked ?? tram));
    setHasFailed(false);
    onTramPress?.();
  });
  const loadNow = useEffectEvent(() => load(getNextTram(nextTram ?? tram)));
  useLayoutEffect(() => {
    if (canChange) {
      return offerTramChange({ press: () => pressNow(), load: () => loadNow() });
    }
  }, [canChange]);

  const lateText = useLateText(PICTURES_TEXT, nextTram !== null);
  return hasFailed ? FAILED_TEXT : lateText;
}
