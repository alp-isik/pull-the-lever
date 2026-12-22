// A player who votes, runs the question back and picks again. An import of this file starts the game for the tests of
// that file, with two questions in a database in memory, and closes the page after each test.
import assert from "node:assert/strict";
import { after, afterEach, before } from "node:test";
import {
  createDilemma,
  FIVE_PEOPLE,
  startGame,
  stopGame,
  toTrack,
  updateDilemma,
  Vote,
  voteLimit,
  waitForPictures,
} from "../../scripts/start-game.js";
import { getAnswer } from "../helpers/steps.js";

export const LAPTOP = { width: 1440, height: 900 };
export const PHONE = { width: 390, height: 844 };
export const TRAM = "oslo";

let browser;
export let origin;
export let page;
export let dilemmas;

before(async () => {
  ({ browser, origin } = await startGame());
  const track = toTrack(FIVE_PEOPLE);
  dilemmas = [
    await createDilemma("First?", track, track),
    await createDilemma("Second?", track, track),
  ];
});

afterEach(async () => {
  assert.deepEqual(page.errors, []);
  await page.context().close();
  await Vote.destroy({ where: {} });
  await voteLimit.resetKey("127.0.0.1");
});

after(stopGame);

// Another tab of the same player.
export async function openTab(context = page.context()) {
  const tab = await context.newPage();
  tab.setDefaultTimeout(6000);
  tab.errors = [];
  tab.on("pageerror", (error) => tab.errors.push(error.message));
  await tab.goto(`${origin}/play`);
  await getAnswer(tab, "top").waitFor();
  await waitForPictures(tab);
  return tab;
}

// A new player on the first question. top, bottom: what stands on its tracks. prepare: gets the browser context
// before the page opens.
export async function openQuestion({
  top = FIVE_PEOPLE,
  bottom = FIVE_PEOPLE,
  viewport = LAPTOP,
  prepare = () => {},
  ...device
} = {}) {
  await updateDilemma(dilemmas[0].id, "First?", toTrack(top), toTrack(bottom));
  const context = await browser.newContext({
    viewport,
    ...device,
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: "tram", value: TRAM }] }],
    },
  });
  await prepare(context);
  page = await openTab(context);
}

export const getRewind = (tab = page) => tab.getByRole("button", { name: /Rewind/ });
export const getNext = (tab = page) =>
  tab.getByRole("button", { name: /Next dilemma|See your results/ });

// Votes and waits for the result.
export async function vote(side, tab = page) {
  await getAnswer(tab, side).click();
  await getNext(tab).waitFor();
}

// The question is open again.
export function waitForQuestion(tab = page) {
  return tab.getByText("Pick a track.", { exact: true }).waitFor();
}

export async function rewind(tab = page) {
  await getRewind(tab).click();
  await waitForQuestion(tab);
}
