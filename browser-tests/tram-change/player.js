// A player with the first tram of the list, for the tests of the change to the next city. An import of this file starts
// the game for the tests of that file, with a database in memory.
import { after, afterEach, before } from "node:test";
import {
  createDilemma,
  FIVE_PEOPLE,
  resetVoteLimit,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  waitForPictures,
} from "../../scripts/start-game.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "../helpers/screens.js";
import { getSavedState } from "../helpers/steps.js";

export const SCREENS = [
  LAPTOP,
  { width: 1920, height: 1000 },
  PHONE,
  SMALL_PHONE,
  PHONE_ON_ITS_SIDE,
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
  await resetVoteLimit();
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
    storageState: getSavedState(origin, { tram: CITIES[0] }),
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

const CHANGE = "Change the trolley and the city";
// The button in the header while it works, and while it is off.
export const getButton = () => page.getByRole("button", { name: CHANGE, disabled: false });
export const getOffButton = () => page.getByRole("button", { name: CHANGE, disabled: true });

// The cities of all trams in the scene.
export function getTrams() {
  return page.evaluate(() =>
    [...document.querySelectorAll('.scene-tram-view[data-view="0"] .scene-tram-picture')].map(
      (image) => image.href.baseVal.match(/\/tram\/([a-z]+)\//)[1],
    ),
  );
}

// Until this one is the only tram: the fade is over.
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
