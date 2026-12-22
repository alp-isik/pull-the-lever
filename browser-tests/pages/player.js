// A player on a page of the game, for the tests of the pages. An import of this file starts the game for the tests of
// that file, with a fresh database in memory, and closes the page after each test.
import { after, afterEach, before } from "node:test";
import { createDilemma, sequelize, startGame, stopGame } from "../../scripts/start-game.js";

export const PHONE = { width: 390, height: 844 };
export const SMALL_PHONE = { width: 320, height: 568 };
export const LAPTOP = { width: 1280, height: 800 };

export let browser;
export let origin;
export let page;

before(async () => {
  ({ browser, origin } = await startGame());
});

afterEach(() => page.context().close());

after(stopGame);

// The page of a new player, with no address yet. options: of the browser context.
export async function openEmptyPage(options) {
  const context = await browser.newContext(options);
  page = await context.newPage();
  page.setDefaultTimeout(5000);
}

// A new player, with two dilemmas in the game.
export async function openPage(path, viewport = LAPTOP) {
  await sequelize.sync({ force: true });
  const tracks = [
    { trackLabel: "5 people", peopleOnTrack: 5 },
    { trackLabel: "1 person", peopleOnTrack: 1 },
  ];
  await createDilemma("First question?", ...tracks);
  await createDilemma("Second question?", ...tracks);
  await openEmptyPage({ viewport, colorScheme: "light" });
  await page.goto(`${origin}${path}`);
}

export async function waitForFocus(text) {
  await page.waitForFunction(
    (expected) =>
      document.activeElement.tagName === "H1" && document.activeElement.textContent === expected,
    text,
  );
}

export const card = (name) => page.getByRole("button", { name });
// A text on the page that a player sees: not the unseen copies that keep the room for it, and not what
// only screen readers get.
export const getSeenText = (text) => page.locator("main").getByText(text).filter({ visible: true });
export const getFocusedText = () => page.evaluate(() => document.activeElement.innerText);
