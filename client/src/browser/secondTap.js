// The second tap of a double tap is meant for what stood there at the first one. When that one opened a page or a
// question, a new button can be under the finger: the second tap on "Play" voted. So a tap soon after another one, at
// the same place, does nothing on a button or a link that was not there yet. A third quick tap does nothing either.
// All other taps go through at once.
// The time and the place decide, not event.detail: an iPhone can say 1 for each tap.
import { isShown } from "./isShown.js";

const SOON_MS = 500;
// Who still taps after this time wants what is there now.
export const FAST_TAPS_END_MS = 2000;
const NEAR_PX = 40;
const PARTS_TO_PRESS = "a, button";

// The last tap that went through, as { part, time, lastTime, x, y, places }. part: what it pressed, or null.
// lastTime: when the newest tap came, also one that was stopped. places: where each part to press was at the tap
// that went through. lastTap is null after a press with a key.
let lastTap = null;

function getPlaces() {
  const parts = [...document.querySelectorAll(PARTS_TO_PRESS)];
  const seenParts = parts.filter((part) => isShown(part, { visibilityProperty: true }));
  return new Map(seenParts.map((part) => [part, part.getBoundingClientRect()]));
}

function isInside(place, x, y) {
  return x >= place.left && x <= place.right && y >= place.top && y <= place.bottom;
}

function isOnSomethingNew({ target, timeStamp, clientX, clientY }) {
  const part = target.closest(PARTS_TO_PRESS);
  // The same button again is aimed, also when it has moved.
  if (!part || !lastTap || part === lastTap.part) {
    return false;
  }
  if (timeStamp - lastTap.lastTime > SOON_MS || timeStamp - lastTap.time > FAST_TAPS_END_MS) {
    return false;
  }
  if (Math.hypot(clientX - lastTap.x, clientY - lastTap.y) > NEAR_PX) {
    return false;
  }
  const place = lastTap.places.get(part);
  return !place || !isInside(place, clientX, clientY);
}

function handleClick(event) {
  // A press with a key follows the focus, not a place. It has 0 in detail.
  if (event.detail === 0) {
    lastTap = null;
    return;
  }
  if (isOnSomethingNew(event)) {
    event.preventDefault();
    event.stopPropagation();
    lastTap.lastTime = event.timeStamp;
    return;
  }
  lastTap = {
    part: event.target.closest(PARTS_TO_PRESS),
    time: event.timeStamp,
    lastTime: event.timeStamp,
    x: event.clientX,
    y: event.clientY,
    places: getPlaces(),
  };
}

export function stopSecondTap() {
  // On the window and with true: before React, the click sound and the link itself.
  window.addEventListener("click", handleClick, true);
}
