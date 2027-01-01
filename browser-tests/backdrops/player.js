// A player with a tram of a city, for the tests of what lies behind the tracks. An import of this file starts the game
// for the tests of that file, with a database in memory.
import { after, afterEach, before } from "node:test";
import {
  createDilemma,
  FIVE_PEOPLE,
  PASSENGERS,
  startGame,
  stopGame,
  toTrack,
  waitForPictures,
} from "../../scripts/start-game.js";
import { LAPTOP } from "../helpers/screens.js";
import { getSavedState } from "../helpers/steps.js";

// With this as the random number, the tram after lisbon is oslo.
const RANDOM_OSLO = 0.4;

let browser;
export let origin;
export let page;

before(async () => {
  ({ browser, origin } = await startGame());
  await createDilemma("First?", toTrack(FIVE_PEOPLE), toTrack(PASSENGERS));
  await createDilemma("Second?", toTrack(FIVE_PEOPLE), toTrack(FIVE_PEOPLE));
});

afterEach(() => page.context().close());

after(stopGame);

// The page for a player with this tram. page.backdrops: the backdrop pictures that it
// asked for.
export async function openPage(
  path,
  { tram, theme = "light", reducedMotion, viewport = LAPTOP, deviceScaleFactor = 1 } = {},
) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
    reducedMotion,
    storageState: getSavedState(origin, { tram, theme }),
  });
  await context.addInitScript((number) => {
    Math.random = () => number;
  }, RANDOM_OSLO);
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.backdrops = [];
  page.on("request", (request) => {
    const [, picture] = request.url().match(/\/backdrops\/([a-z]+\/[a-z]+-\d)/) ?? [];
    if (picture) {
      page.backdrops.push(picture);
    }
  });
  await page.goto(origin + path);
  await page.locator(".scene-stage").waitFor();
  await waitForPictures(page);
  await page.waitForLoadState("networkidle");
}
