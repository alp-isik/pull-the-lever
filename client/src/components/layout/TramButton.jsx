// The button in the header, next to the sound, on the pages with a scene: the next city and its trolley fade in
// (scene/tram/useTramChange.js). It is off while the trolley can not change, such as after a vote. It keeps its room and
// its focus then, so nothing moves.
import { tramButton } from "../../styles/classes.js";
import { TrolleyIcon } from "../icons.jsx";
import { useTramControl } from "../scene/tram/tramControl.js";

const NAME = "Change the trolley and the city";

export default function TramButton() {
  const { control, isHidden } = useTramControl();
  // The next trolley loads when the player comes near the button, so the page itself loads nothing more.
  const handleNear = () => control?.load();
  if (isHidden) {
    return null;
  }
  return (
    <button
      type="button"
      className={tramButton}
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
