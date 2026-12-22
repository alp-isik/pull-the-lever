// The waiting tram is a button, on the front page and on every question before the vote. What a press does, also
// during the ride: useTramChange.js.
import { getStaging } from "../useStaging.js";
import { getViewLayout, TRAM_VIEWS, WAITING_POSE } from "./tramPose.js";

// The place of the waiting tram in the scene, in scene units: how far its sides are from the middle of the
// window, and its top and height on the stage (scene.css: .scene-tram-button).
function getPlace() {
  const { x, y } = WAITING_POSE;
  const { imageX, imageY, imageWidth, imageHeight } = getViewLayout(TRAM_VIEWS[0]);
  const left = x + imageX - getStaging().camera.wait;
  return {
    "--tram-left": left,
    "--tram-right": left + imageWidth,
    "--tram-top": y + imageY,
    "--tram-height": imageHeight,
  };
}

// The button over the painted tram. onPress: gets the button. onComeNear: the next tram loads when the player
// comes near the button, so the page itself loads nothing more.
export default function TramButton({ onPress, onComeNear }) {
  return (
    <button
      type="button"
      aria-label="Change the trolley"
      className="scene-tram-button"
      style={getPlace()}
      onClick={(event) => onPress(event.currentTarget)}
      onPointerEnter={onComeNear}
      onPointerDown={onComeNear}
      onFocus={onComeNear}
    />
  );
}
