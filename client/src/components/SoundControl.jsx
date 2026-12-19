import { useEffect, useRef, useState } from "react";
import { getVolume, saveVolume, setVolume, switchSound } from "../sounds.js";
import { SpeakerIcon, SpeakerOffIcon } from "./icons.jsx";
import { soundButton, volumeSlider } from "./styles.js";

// The sound button in the header, next to the theme switch, and the volume slider that comes out
// under it while the mouse or the focus is there (toy.css). At 0 the sound is off. The icon shows how
// it is now, and the name of the button says what a press does, as on the theme switch.
export default function SoundControl() {
  const [volume, setShownVolume] = useState(getVolume);
  const sliderRef = useRef(null);

  // The browser's own "change" event comes when the player lets go of the slider. React calls
  // onChange on every step.
  useEffect(() => {
    const slider = sliderRef.current;
    slider.addEventListener("change", saveVolume);
    return () => slider.removeEventListener("change", saveVolume);
  }, []);

  function handleSlide(event) {
    setVolume(Number(event.target.value));
    setShownVolume(getVolume());
  }

  function handlePress() {
    switchSound();
    setShownVolume(getVolume());
  }

  // No title: it would cover the slider.
  return (
    <div className="toy-volume">
      <button
        type="button"
        className={soundButton}
        onClick={handlePress}
        aria-label={volume > 0 ? "Turn the sound off" : "Turn the sound on"}
      >
        <span className="toy-key-face">{volume > 0 ? <SpeakerIcon /> : <SpeakerOffIcon />}</span>
      </button>
      <div className="toy-volume-out">
        <input
          ref={sliderRef}
          type="range"
          className={volumeSlider}
          style={{ "--volume": `${volume}%` }}
          min="0"
          max="100"
          step="5"
          value={volume}
          onChange={handleSlide}
          aria-label="Volume"
          aria-valuetext={`${volume}%`}
        />
      </div>
    </div>
  );
}
