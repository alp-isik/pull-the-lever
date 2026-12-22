// A player with a tram of a city, for the tests of what lies behind the tracks. An import of this file starts the game
// for the tests of that file, with a database in memory.
import { after, afterEach, before } from "node:test";
import {
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  waitForPictures,
} from "../../scripts/start-game.js";

const LAPTOP = { width: 1280, height: 800 };
const PASSENGERS = { label: "2 passengers", people: 2 };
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

// The page for a player with this tram. page.backdrops, page.borders: the backdrop and border pictures that
// it asked for.
export async function openPage(
  path,
  { tram, theme = "light", reducedMotion, viewport = LAPTOP, deviceScaleFactor = 1 } = {},
) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
    reducedMotion,
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [
            { name: "tram", value: tram },
            { name: "theme", value: theme },
          ],
        },
      ],
    },
  });
  await context.addInitScript((number) => {
    Math.random = () => number;
  }, RANDOM_OSLO);
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.backdrops = [];
  page.borders = [];
  page.on("request", (request) => {
    const [, folder, picture] =
      request.url().match(/\/(backdrops|borders)\/([a-z]+\/[a-z]+(?:-\d)?)/) ?? [];
    if (picture) {
      page[folder].push(picture);
    }
  });
  await page.goto(origin + path);
  await page.locator(".scene-stage").waitFor();
  await waitForPictures(page);
  await page.waitForLoadState("networkidle");
}
