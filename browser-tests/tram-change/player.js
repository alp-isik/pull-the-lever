// A player with the first tram of the list, for the tests of the ride to the next city. An import of this file starts
// the game for the tests of that file, with a database in memory.
import { after, afterEach, before } from "node:test";
import {
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  voteLimit,
  waitForPictures,
} from "../../scripts/start-game.js";

const LAPTOP = { width: 1280, height: 800 };
export const SCREENS = [
  LAPTOP,
  { width: 1920, height: 1000 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
  { width: 844, height: 390 },
];
export const CITIES = ["istanbul", "oslo", "lisbon", "melbourne", "countryside"];

let browser;
export let origin;
export let page;
// The two questions of the game.
export let dilemmas;

before(async () => {
  ({ browser, origin } = await startGame());
  dilemmas = [
    await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE)),
    await createDilemma("Second?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE)),
  ];
});

afterEach(async () => {
  await page.context().close();
  await voteLimit.resetKey("127.0.0.1");
  await updateDilemma(dilemmas[0].id, "First?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
});

after(stopGame);

// The front page, or another one, for a player with the first tram of the list. page.trams: the addresses of
// the tram pictures that the page asked for. prepare: runs before the page opens.
export async function openFrontPage({
  viewport = LAPTOP,
  reducedMotion,
  path = "/",
  prepare = () => {},
} = {}) {
  const context = await browser.newContext({
    viewport,
    reducedMotion,
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: "tram", value: CITIES[0] }] }],
    },
  });
  page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.trams = [];
  page.on("request", (request) => {
    const [, picture] = request.url().match(/\/tram\/([a-z]+\/[a-z]+(-\d+)?)/) ?? [];
    if (picture) {
      page.trams.push(picture);
    }
  });
  page.errors = [];
  page.on("pageerror", (error) => page.errors.push(error.message));
  await prepare();
  await page.goto(origin + path);
  await page.locator(".scene-stage").waitFor();
  await waitForPictures(page);
}

// The first question, when the tram can change.
export async function openQuestion(options) {
  await openFrontPage({ ...options, path: "/play" });
  await getButton().waitFor();
}

const RIDE = "Ride to the next city";
// The button in the header while it works, and while it is off.
export const getButton = () => page.getByRole("button", { name: RIDE, disabled: false });
export const getOffButton = () => page.getByRole("button", { name: RIDE, disabled: true });
export const getSavedTram = () => page.evaluate(() => localStorage.getItem("tram"));

// The cities of all trams in the scene.
export function getTrams() {
  return page.evaluate(() =>
    [...document.querySelectorAll('.scene-tram-view[data-view="0"] .scene-tram-picture')].map(
      (image) => image.href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
    ),
  );
}

export async function waitForTram(city) {
  await page.waitForFunction(
    (city) => {
      const images = document.querySelectorAll(
        '.scene-tram-view[data-view="0"] .scene-tram-picture',
      );
      return images.length === 1 && images[0].href.baseVal.includes(`/tram/${city}/`);
    },
    city,
    { polling: "raf" },
  );
}

async function waitForMotion(isDriving) {
  await page.waitForFunction(
    (isDriving) => document.querySelector(".scene-tram").getAnimations().length > 0 === isDriving,
    isDriving,
    { polling: "raf" },
  );
}

// Waits until the ride starts.
export const waitForStart = () => waitForMotion(true);
// For a tram that is on its way in: until it stands, and the player is back.
export const waitForStop = () => waitForMotion(false);
