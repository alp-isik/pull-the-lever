// Screen readers read a live region out loud when its text changes. They often miss a live region
// that comes onto the page together with its text. So Layout.jsx keeps two empty live regions on
// every page, and announce() changes their text.

export const STATUS_REGION_ID = "status-announcer";
export const ALERT_REGION_ID = "alert-announcer";

// The text is cleared first and set a moment later. Then the same message twice in a row is
// read out twice.
const SET_DELAY_MS = 100;
const pendingTimers = {};

// isUrgent: an error. Screen readers read it at once, and stop what they were reading.
export function announce(message, isUrgent = false) {
  const regionId = isUrgent ? ALERT_REGION_ID : STATUS_REGION_ID;
  const region = document.getElementById(regionId);
  clearTimeout(pendingTimers[regionId]);
  region.textContent = "";
  pendingTimers[regionId] = setTimeout(() => {
    region.textContent = message;
  }, SET_DELAY_MS);
}
