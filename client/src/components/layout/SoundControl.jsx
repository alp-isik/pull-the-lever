import { useEffect, useRef, useState } from "react";
import { getVolume, rememberVolume, saveVolume, setVolume, switchSound } from "../../sounds.js";
import { soundButton, volumeSlider } from "../../styles/classes.js";
import { SpeakerIcon, SpeakerOffIcon } from "../icons.jsx";

// The sound button in the header, next to the theme switch, and the volume slider that comes out
// under it while the mouse or the keyboard focus is there (toy.css). Escape closes it. A device where
// nothing can hover, such as a phone, has no slider: it has its own volume keys. At 0 the sound is off.
// The icon shows how it is now, and the name of the button says what a press does, as on the theme
// switch.
export default function SoundControl() {
  const [volume, setShownVolume] = useState(getVolume);
  // Escape closed the slider. It stays closed until the mouse or the focus leaves, or until the mouse
  // comes: after a click, a key such as Escape makes the focus show.
  const [isClosed, setIsClosed] = useState(false);
  const controlRef = useRef(null);
  const buttonRef = useRef(null);
  const sliderRef = useRef(null);

  // The browser's own "change" event comes when the player lets go of the slider. React calls
  // onChange on every step.
  useEffect(() => {
    const slider = sliderRef.current;
    slider.addEventListener("change", saveVolume);
    return () => slider.removeEventListener("change", saveVolume);
  }, []);

  // On the document, because under the mouse the focus can be anywhere.
  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === "Escape" && controlRef.current.matches(":hover, :has(:focus-visible)")) {
        setIsClosed(true);
        // The focus must not stay on a slider that nobody sees.
        if (document.activeElement === sliderRef.current) {
          buttonRef.current.focus();
        }
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, []);

  function handleBlur(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsClosed(false);
    }
  }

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
    <div
      ref={controlRef}
      className="toy-volume"
      data-closed={isClosed || undefined}
      onPointerEnter={() => setIsClosed(false)}
      onPointerLeave={() => setIsClosed(false)}
      onBlur={handleBlur}
    >
      <button
        ref={buttonRef}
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
          onFocus={rememberVolume}
          onPointerDown={rememberVolume}
          onChange={handleSlide}
          // The Tab key opens the slider, but not when Escape has closed it: then it goes past it.
          tabIndex={isClosed ? -1 : undefined}
          aria-label="Volume"
          aria-valuetext={`${volume}%`}
        />
      </div>
    </div>
  );
}
