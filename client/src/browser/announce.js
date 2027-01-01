// Screen readers read a live region out loud when its text changes, but often miss one that comes onto the page with
// its text. So Layout.jsx keeps two empty ones on every page, and announce() changes their text.

export const STATUS_REGION_ID = "status-announcer";
export const ALERT_REGION_ID = "alert-announcer";

// The text is cleared first and set a moment later, so the same message twice in a row is read twice.
const SET_DELAY_MS = 100;
// After this long the message goes away, so nobody who reads on through the page finds an old error there.
const STAY_MS = 7000;
// The one timer of each region: it sets the text, and then takes it away.
const timers = {};
// The text that waits for its timer in each region, or null when none waits.
const pendingTexts = {};

// isUrgent: an error. Screen readers read it at once, and stop what they were reading.
// A message that comes while an earlier one still waits is added after it, so both are read.
export function announce(message, isUrgent = false) {
  const regionId = isUrgent ? ALERT_REGION_ID : STATUS_REGION_ID;
  const region = document.getElementById(regionId);
  const waitingText = pendingTexts[regionId];
  const text = waitingText ? `${waitingText} ${message}` : message;
  clearTimeout(timers[regionId]);
  region.textContent = "";
  pendingTexts[regionId] = text;
  timers[regionId] = setTimeout(() => {
    region.textContent = text;
    pendingTexts[regionId] = null;
    timers[regionId] = setTimeout(() => {
      region.textContent = "";
    }, STAY_MS);
  }, SET_DELAY_MS);
}
