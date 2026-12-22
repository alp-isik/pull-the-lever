// The painted lever is a second place for the answer “Pull it”: the mouse over it points at that answer, and a press
// gives it. Only for a mouse and a finger: the keyboard and screen readers have the card.
import { PLAYER_ON_TRACK } from "../geometry.js";
import { getStaging } from "../useStaging.js";

// The sides of the lever from the middle of the base of the player with the lever, in scene units.
const LEVER = { left: -8, right: 84, top: -98, bottom: 8 };

// The place in the scene, in scene units: how far its sides are from the middle of the window, and its top and
// height on the stage (scene.css: .scene-lever-button). isOnTrack: see Player.jsx.
function getPlace(isOnTrack) {
  const { player, camera } = getStaging();
  const { x, y, scale = 1 } = isOnTrack ? PLAYER_ON_TRACK : player;
  const middle = x - camera.wait;
  return {
    "--lever-left": middle + LEVER.left * scale,
    "--lever-width": (LEVER.right - LEVER.left) * scale,
    "--lever-top": y + LEVER.top * scale,
    "--lever-height": (LEVER.bottom - LEVER.top) * scale,
  };
}

// onPointAt: gets true when the pointer comes, and false when it leaves. onPull: a press.
export default function LeverButton({ isOnTrack, onPointAt, onPull }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      className="scene-lever-button"
      style={getPlace(isOnTrack)}
      onPointerEnter={() => onPointAt(true)}
      onPointerLeave={() => onPointAt(false)}
      // The focus stays where it is.
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPull}
    />
  );
}
