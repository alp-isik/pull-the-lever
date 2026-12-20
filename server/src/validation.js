// The client has a copy of these limits in client/src/limits.js. Change both together.
export const MAX_DILEMMA_LENGTH = 200;
// What stands on a track, for example "5 people". The game draws 1 to 5 people on each track.
export const MAX_TRACK_LABEL_LENGTH = 30;
export const MIN_PEOPLE_ON_TRACK = 1;
export const MAX_PEOPLE_ON_TRACK = 5;
export const MAX_SUGGESTION_LENGTH = 300;
export const MAX_REPORT_LENGTH = 300;
// The name of a browser in a report, such as "Chrome 142 on Windows". Only the server has this limit.
export const MAX_BROWSER_LENGTH = 60;
// How many suggestions or reports the admin page gets at once. Only the server has this limit.
export const MAX_LISTED = 500;

// The pages with a link to the report page: the home page and the end screen.
const REPORT_PAGES = ["home", "results"];
const THEMES = ["light", "dark"];
// For example "390 x 844".
const WINDOW_SIZE = /^[0-9]{1,5} x [0-9]{1,5}$/;

const DIGITS_ONLY = /^[0-9]+$/;
// The biggest number that fits an ID column (INTEGER) in every database.
const MAX_ID = 2 ** 31 - 1;
// The text shows on one line, so a line break or a tab becomes a space.
const LINE_BREAKS_AND_TABS = /[\t\n\v\f\r]/g;
// Other control characters, and the characters that flip the direction of the text around them
// (U+202A to U+202E, U+2066 to U+2069). They could hide or reorder text on the admin page.
const HIDDEN_CHARACTERS = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu;
// A character that a person can see: no space, no control or format character, and none of the few
// letters that are blank. Emojis use some of the others inside, so those stay in the text.
const VISIBLE_CHARACTER = /[^\p{Z}\p{C}\p{Default_Ignorable_Code_Point}\u2800]/u;

// Turn a route parameter or body value into a positive whole number, or null.
// Accept only a number, such as 3, or a string of digits, such as "3".
// Anything else is not an ID: "1e0", "0x1", " 1", "1.0", [3] or an object.
export function parseId(value) {
  let id = null;
  if (typeof value === "number") {
    id = value;
  } else if (typeof value === "string" && DIGITS_ONLY.test(value)) {
    id = Number(value);
  }

  if (Number.isInteger(id) && id > 0 && id <= MAX_ID) {
    return id;
  }
  return null;
}

// Remove the characters above and the spaces at both ends.
function cleanText(text) {
  return text.replace(LINE_BREAKS_AND_TABS, " ").replace(HIDDEN_CHARACTERS, "").trim();
}

// Turn a body value into clean text, or null.
// null when it is not a string, or when the clean text shows nothing or is longer than maxLength.
export function parseText(value, maxLength) {
  if (typeof value !== "string") {
    return null;
  }

  const text = cleanText(value);
  if (!VISIBLE_CHARACTER.test(text) || text.length > maxLength) {
    return null;
  }
  return text;
}

function isValidPeopleCount(value) {
  if (Number.isInteger(value) && value >= MIN_PEOPLE_ON_TRACK && value <= MAX_PEOPLE_ON_TRACK) {
    return true;
  }
  return false;
}

// Turn a track from the body into { trackLabel, peopleOnTrack } with a clean label, or null.
export function parseTrack(track) {
  if (typeof track !== "object" || track === null) {
    return null;
  }

  const trackLabel = parseText(track.trackLabel, MAX_TRACK_LABEL_LENGTH);
  if (!trackLabel || !isValidPeopleCount(track.peopleOnTrack)) {
    return null;
  }
  return { trackLabel, peopleOnTrack: track.peopleOnTrack };
}

// Read the facts that come with a report. The text is what counts, so a fact that is missing or
// wrong becomes null and never stops the report.
export function parseReportFacts(body) {
  const { page, dilemmaId, windowSize, browser, theme } = body;
  return {
    page: REPORT_PAGES.includes(page) ? page : null,
    dilemmaId: parseId(dilemmaId),
    windowSize: typeof windowSize === "string" && WINDOW_SIZE.test(windowSize) ? windowSize : null,
    browser: parseText(browser, MAX_BROWSER_LENGTH),
    theme: THEMES.includes(theme) ? theme : null,
  };
}
