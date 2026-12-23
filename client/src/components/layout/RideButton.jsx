// The button in the header, next to the sound, on the pages with a scene: the player rides with the trolley to the next
// city, and another press on the way makes him hurry (scene/tram/useTramChange.js). It is off while the trolley can
// not change, such as after a vote. It keeps its room and its focus then, so nothing moves. The page says in words where
// the ride goes.
import { rideButton } from "../../styles/classes.js";
import { TrolleyIcon } from "../icons.jsx";
import { useRideControl } from "../scene/tram/rideControl.js";

const NAME = "Change the trolley and the city";

export default function RideButton() {
  const { control, isHidden } = useRideControl();
  // The next trolley loads when the player comes near the button, so the page itself loads nothing more.
  const handleNear = () => control?.load();
  if (isHidden) {
    return null;
  }
  return (
    <button
      type="button"
      className={rideButton}
      aria-disabled={control === null}
      aria-label={NAME}
      title={NAME}
      onClick={() => control?.press()}
      onPointerEnter={handleNear}
      onPointerDown={handleNear}
      onFocus={handleNear}
    >
      <span className="toy-key-face">
        <TrolleyIcon />
      </span>
    </button>
  );
}
