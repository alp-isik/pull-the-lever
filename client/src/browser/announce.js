// Screen readers read a live region out loud when its text changes. They often miss a live region
// that comes onto the page together with its text. So Layout.jsx keeps two empty live regions on
// every page, and announce() changes their text.

export const STATUS_REGION_ID = "status-announcer";
export const ALERT_REGION_ID = "alert-announcer";

// The text is cleared first and set a moment later. Then the same message twice in a row is
// read out twice.
const SET_DELAY_MS = 100;
// After this long, a screen reader has taken the message, and it goes away. Else somebody who reads
// on through the page would find it there later, such as an error that is long solved.
const STAY_MS = 7000;
// The one timer of each region: it sets the text, and then takes it away.
const timers = {};
// The text that waits for its timer in each region, or null when none waits.
const pendingTexts = {};

// isUrgent: an error. Screen readers read it at once, and stop what they were reading.
// A message that comes while an earlier one still waits is added after it, so both are read.
// Example: with reduce motion on, the Play page's note and its results come at the same moment.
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
