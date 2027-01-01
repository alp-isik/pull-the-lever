// Pictures that did not load, for example because the line was gone for a moment. It is the one place that knows them:
// none of them ever shows the browser's broken icon, and each one loads again by itself, for every picture on the page
// (an <img>, an <image> of an SVG, a background, a mask and a painted rim).
// It also turns the light of the pictures after a flip of the theme switch: they stay as they are until those of the
// other half of the day are there.
import { isShown } from "../../../browser/isShown.js";
import { getPictureMode, getPageMode, setPictureMode } from "../../../browser/mode.js";
import { getTwinUrl } from "./sprites.js";

// How long until the next try. Each try that fails doubles it, up to the longest one.
const FIRST_WAIT_MS = 2000;
const LONGEST_WAIT_MS = 30000;

const PICTURES = "img[src], image[href]";
const CSS_URL = /url\("([^"]+)"\)/g;

// The addresses that loaded, and those that failed the last time.
const loaded = new Set();
const failed = new Set();
// The pictures of the styles that a part of the page waited for, by address. The browser can drop a picture that
// nothing holds, and then the way back to a page waits for it again.
const kept = new Map();
// The requests that run now, by address.
const requests = new Map();
let wait = FIRST_WAIT_MS;
let timer = null;
let repaints = 0;

const toAddress = (url) => new URL(url, document.baseURI).href;

function getAddress(picture) {
  return toAddress(picture.getAttribute("href") ?? picture.getAttribute("src"));
}

function addFailed(address) {
  loaded.delete(address);
  failed.add(address);
  planCheck();
}

// Resolves to the picture, or to null when it does not load.
function askFor(url) {
  const address = toAddress(url);
  if (!requests.has(address)) {
    const request = new Promise((resolve) => {
      const picture = new Image();
      picture.onload = () => {
        showAll(address);
        resolve(picture);
      };
      picture.onerror = () => {
        addFailed(address);
        resolve(null);
      };
      picture.src = address;
    });
    requests.set(address, request);
    request.then(() => requests.delete(address));
  }
  return requests.get(address);
}

function showAll(address) {
  const hasFailed = failed.delete(address);
  loaded.add(address);
  for (const picture of document.querySelectorAll("[data-missing]")) {
    if (getAddress(picture) === address) {
      if (hasFailed) {
        // The same address once more makes the browser take the picture that is there now.
        const name = picture.hasAttribute("href") ? "href" : "src";
        picture.setAttribute(name, picture.getAttribute(name));
      }
      delete picture.dataset.missing;
    }
  }
}

// A picture hides (index.css) until it has loaded. When one fails, the browser can draw its broken icon for a frame
// before the event comes, so hiding it then is too late. The answer comes from askFor and not from the load event of
// the picture itself, because Chrome does not always send one for an <image>.
function hideUntilLoaded(picture) {
  const isMissing = !loaded.has(getAddress(picture));
  picture.toggleAttribute("data-missing", isMissing);
  if (isMissing) {
    askFor(getAddress(picture));
  }
}

function findPictures(node) {
  return node instanceof Element ? [node, ...node.querySelectorAll(PICTURES)] : [];
}

function handleChanges(changes) {
  const parts = changes.flatMap(({ type, target, addedNodes }) =>
    type === "attributes" ? [target] : [...addedNodes].flatMap(findPictures),
  );
  const pictures = parts.filter((part) => part.matches(PICTURES));
  pictures.forEach(hideUntilLoaded);
  if (pictures.length > 0) {
    // New pictures come with new parts, and those can have pictures in their styles.
    planCheck();
  }
}

// Every part of the page, or of root, with a picture in its styles, as { part, addresses }.
function getPaintedParts(root = document.body) {
  return [...root.querySelectorAll("*")].flatMap((part) => {
    const { backgroundImage, borderImageSource, maskImage } = getComputedStyle(part);
    const urls = [...`${backgroundImage} ${borderImageSource} ${maskImage}`.matchAll(CSS_URL)];
    const addresses = urls.map(([, url]) => url).filter((url) => !url.startsWith("data:"));
    // The browser loads nothing for a part without a box.
    return addresses.length > 0 && isShown(part) ? [{ part, addresses }] : [];
  });
}

// The browser asks again for a picture in the styles only when it works out the style anew. A new value of a custom
// property makes it do that, and an address in the style of the part itself must be written again. An address in a
// normal rule of a style sheet stays lost, so there it stands in a custom property.
function paintAgain(part) {
  repaints += 1;
  part.style.setProperty("--repaint", repaints);
  for (const name of ["backgroundImage", "maskImage"]) {
    const value = part.style[name];
    if (value !== "") {
      part.style[name] = "none";
      part.style[name] = value;
    }
  }
}

// The browser has this picture at hand, so whatever shows it has it too.
function isAtHand(url) {
  const picture = new Image();
  picture.src = url;
  return picture.complete && picture.naturalWidth > 0;
}

// A picture in the styles that failed has no event, so this looks for those that the browser does not have.
async function checkStyles() {
  const parts = getPaintedParts();
  const inStyles = new Set(parts.flatMap(({ addresses }) => addresses));
  const missing = new Set(
    [...inStyles].filter((address) => !loaded.has(address) && !isAtHand(address)),
  );
  await Promise.all([...missing].map(askFor));
  for (const { part, addresses } of parts) {
    if (addresses.some((address) => missing.has(address) && loaded.has(address))) {
      paintAgain(part);
    }
  }
}

// Gives the pictures on the page the light of the theme, when all of them are there in that light.
async function turnLight() {
  const mode = getPageMode();
  if (mode === getPictureMode()) {
    return;
  }
  const inUse = [
    ...[...document.querySelectorAll(PICTURES)].map(getAddress),
    ...getPaintedParts().flatMap(({ addresses }) => addresses),
  ];
  const twins = new Set(inUse.map((address) => getTwinUrl(address, mode)).filter(Boolean));
  // Only what is not there yet, so on a weak line each try gets further.
  const missing = [...twins].filter((url) => !loaded.has(toAddress(url)));
  const answers = await Promise.all(missing.map(loadPicture));
  if (answers.every(Boolean) && getPageMode() === mode) {
    setPictureMode(mode);
  }
}

// Loads what is missing on the page, and goes on from time to time until all of it is there.
export async function checkPictures() {
  clearTimeout(timer);
  timer = null;
  await Promise.all([...[...failed].map(askFor), checkStyles(), turnLight()]);
  if (failed.size === 0) {
    wait = FIRST_WAIT_MS;
    return;
  }
  wait = Math.min(wait * 2, LONGEST_WAIT_MS);
  planCheck();
}

function planCheck() {
  timer ??= setTimeout(checkPictures, wait);
}

export function hasMissingPictures() {
  return failed.size > 0;
}

// The pictures in this part of the page that should show now, as { address, picture }. picture: a copy, which tells
// when the browser has it.
export function findShownPictures(root) {
  const images = [...root.querySelectorAll(PICTURES)];
  const inPage = images.filter((image) => !("hidden" in image.dataset)).map(getAddress);
  const inStyles = getPaintedParts(root).flatMap(({ addresses }) => addresses);
  return [...new Set([...inPage, ...inStyles])].map((address) => {
    const picture = kept.get(address) ?? new Image();
    picture.src ||= address;
    return { address, picture };
  });
}

export function isThere({ address, picture }) {
  if (loaded.has(address)) {
    return true;
  }
  const isLoaded = picture.complete && picture.naturalWidth > 0;
  if (isLoaded) {
    kept.set(address, picture);
  }
  return isLoaded;
}

// Loads a picture, so it shows at once when the page uses it. Returns false when that fails.
export async function loadPicture(url) {
  const picture = await askFor(url);
  await picture?.decode().catch(() => {});
  return picture !== null;
}

// From the start of the app.
export function watchPictures() {
  new MutationObserver(handleChanges).observe(document.body, {
    subtree: true,
    childList: true,
    attributeFilter: ["href", "src"],
  });
  window.addEventListener("online", () => {
    wait = FIRST_WAIT_MS;
    checkPictures();
  });
  // A picture can fail also when askFor got it. The event does not bubble, so <html> catches it on its way down.
  document.documentElement.addEventListener(
    "error",
    ({ target }) => {
      if (target instanceof Element && target.matches(PICTURES)) {
        target.dataset.missing = "";
        addFailed(getAddress(target));
      }
    },
    true,
  );
  // The front page is there before the app (front-page.js).
  for (const picture of document.images) {
    if (picture.naturalWidth === 0) {
      hideUntilLoaded(picture);
    }
  }
}
