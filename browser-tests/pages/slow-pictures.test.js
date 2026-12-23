// A slow line: after 2 seconds a quiet line of text says what the page waits for, in room that is there already, and it
// goes when the wait is over.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "../helpers/screens.js";
import { holdRequests } from "../helpers/steps.js";
import { card, openEmptyPage, openPage, origin, page } from "./player.js";

const PICTURES_TEXT = "Loading the pictures…";
const LATE_TEXT = "The next trolley is late…";
const FAILED_TEXT = "No trolley now. Try again.";
// Longer than the 2 seconds before a text comes.
const LONG_MS = 2600;
const FRONT_LINE = "A game of trolley problems";
const PLAY_LINE = "Pick a track.";
const RIDE = "Change the trolley and the city";

const getLine = (text) => page.locator("main").getByText(text, { exact: true });
const getSpoken = (text) =>
  page.locator("#status-announcer").getByText(text).waitFor({ state: "attached" });

// Where each part of the page is.
const getPlaces = () =>
  page.evaluate(() =>
    [...document.querySelectorAll("header, main p, main h1, main h2, main a, main button")].map(
      (part) => {
        const { top, height } = part.getBoundingClientRect();
        return [top, height];
      },
    ),
  );

async function openGame(path, { viewport = LAPTOP, held } = {}) {
  await openPage("/privacy", viewport);
  await page.addInitScript(() => localStorage.setItem("tram", "istanbul"));
  const letGo = held && (await holdRequests(page, held));
  // The pictures of the test can hold up the load event.
  await page.goto(origin + path, { waitUntil: "domcontentloaded" });
  return letGo;
}

for (const viewport of [LAPTOP, PHONE, SMALL_PHONE, PHONE_ON_ITS_SIDE]) {
  for (const [path, line] of [
    ["/", FRONT_LINE],
    ["/play", PLAY_LINE],
  ]) {
    test(`pictures that take long, ${path} at ${viewport.width} px: a line says so, and nothing moves`, async () => {
      const letGo = await openGame(path, { viewport, held: /\/(tracks|backdrops)\// });
      await getLine(line).waitFor();
      const places = await getPlaces();
      await getLine(PICTURES_TEXT).waitFor();
      assert.deepEqual(await getPlaces(), places);
      await getSpoken(PICTURES_TEXT);
      // It does not give up while they are on their way.
      await page.waitForTimeout(1000);
      assert.equal(await getLine(PICTURES_TEXT).count(), 1);
      letGo();
      await getLine(line).waitFor();
      assert.equal(await getLine(PICTURES_TEXT).count(), 0);
      assert.deepEqual(await getPlaces(), places);
    });
  }
}

// The biggest difference between two screenshots, in one color of one point: 0 to 255.
function compareShots(shots) {
  const texts = shots.map((shot) => shot.toString("base64"));
  return page.evaluate(async ([one, other]) => {
    const [first, second] = await Promise.all(
      [one, other].map(async (text) => {
        const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
        const picture = await createImageBitmap(new Blob([bytes]));
        const context = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
        context.drawImage(picture, 0, 0);
        return context.getImageData(0, 0, picture.width, picture.height).data;
      }),
    );
    return first.reduce((most, value, at) => Math.max(most, Math.abs(value - second[at])), 0);
  }, texts);
}

for (const [viewport, light] of [
  [LAPTOP, "light"],
  [PHONE, "dark"],
]) {
  test(`the front page on a slow line, ${light} at ${viewport.width} px: a plain place, and then the whole scene`, async () => {
    await openEmptyPage({ viewport, colorScheme: light });
    const letGoApp = await holdRequests(page, /\/assets\/index-.+\.js/);
    const letGoPeople = await holdRequests(page, /\/dolls\//);
    const letGoGround = await holdRequests(page, /\/(tracks|ground|backdrops)\//);
    await page.goto(origin, { waitUntil: "commit" });
    await getLine(FRONT_LINE).waitFor();
    // The land and the tracks, without the title that lies over the sky on a phone.
    const scene = await page.locator("main .scene-window").boundingBox();
    const clip = { ...scene, y: scene.y + scene.height / 2, height: scene.height / 2 };
    const getShot = () => page.screenshot({ clip });
    // Before the app is there.
    await getLine(PICTURES_TEXT).waitFor();
    const plain = await getShot();
    assert.equal(await getLine(FRONT_LINE).isVisible(), false);

    letGoApp();
    await page.locator("main .scene-stage").waitFor({ state: "attached" });
    await page.waitForTimeout(500);
    assert.ok((await compareShots([plain, await getShot()])) <= 2, "the app shows a piece");
    letGoPeople();
    await page.waitForTimeout(500);
    assert.ok((await compareShots([plain, await getShot()])) <= 2, "the people show alone");
    assert.equal(await getLine(PICTURES_TEXT).isVisible(), true);

    letGoGround();
    await getLine(FRONT_LINE).waitFor();
    assert.equal(await getLine(PICTURES_TEXT).count(), 0);
    assert.ok((await compareShots([plain, await getShot()])) > 50, "the scene is there");
  });
}

test("the big button of the front page works while the pictures load", async () => {
  await openGame("/", { held: /\/(tracks|backdrops)\// });
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await page.getByText("First question?").waitFor();
});

test("the way back to the front page shows the scene at once, without the plain place", async () => {
  await openGame("/");
  await rideButton().waitFor();
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await rideButton().waitFor();
  await page.evaluate(() => {
    window.plainFrames = 0;
    const look = () => {
      window.plainFrames += document.querySelectorAll(".scene-empty-ground").length;
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goBack();
  await getLine(FRONT_LINE).waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.plainFrames), 0);
});

test("only the backdrop is late: the line says so too", async () => {
  const letGo = await openGame("/play", { held: "**/backdrops/**" });
  await getLine(PICTURES_TEXT).waitFor();
  letGo();
  await getLine(PLAY_LINE).waitFor();
});

test("a normal line, or late pictures that nobody sees yet: no text", async () => {
  await openGame("/play", { held: /\/dolls\/.+\/scared/ });
  await getLine(PLAY_LINE).waitFor();
  await page.evaluate((text) => {
    window.hasSaidIt = false;
    new MutationObserver(() => {
      window.hasSaidIt ||= document.body.textContent.includes(text);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }, PICTURES_TEXT);
  await page.waitForTimeout(LONG_MS);
  assert.equal(await page.evaluate(() => window.hasSaidIt), false);
});

test("a picture that failed: the line stays until it has come", async () => {
  await openPage("/privacy");
  await page.route("**/tracks/**", (route) => route.abort());
  await page.goto(`${origin}/play`, { waitUntil: "domcontentloaded" });
  await getLine(PICTURES_TEXT).waitFor();
  await page.waitForTimeout(1000);
  assert.equal(await getLine(PICTURES_TEXT).count(), 1);
  await page.unroute("**/tracks/**");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await getLine(PLAY_LINE).waitFor();
});

test("an answer that waits for the pictures of the hit says so, and then the trolley drives", async () => {
  const letGo = await openGame("/play", { held: /\/dolls\/.+\/dead/ });
  await getLine(PLAY_LINE).waitFor();
  const cards = () => card("Leave it").boundingBox();
  const place = await cards();
  await card("Leave it").click();
  await page.waitForTimeout(1000);
  assert.equal(await getLine(PICTURES_TEXT).count(), 0);
  await getLine(PICTURES_TEXT).waitFor();
  assert.deepEqual(await cards(), place);
  letGo();
  await getLine(PICTURES_TEXT).waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Next dilemma" }).waitFor();
});

for (const viewport of [LAPTOP, SMALL_PHONE]) {
  for (const [path, line] of [
    ["/", FRONT_LINE],
    ["/play", PLAY_LINE],
  ]) {
    test(`the next trolley is late, or does not come, ${path} at ${viewport.width} px`, async () => {
      await openGame(path, { viewport });
      const ride = page.getByRole("button", { name: RIDE, disabled: false });
      await ride.waitFor();
      await getLine(line).waitFor();
      const places = await getPlaces();
      let answer;
      const hasAnswer = new Promise((resolve) => {
        answer = resolve;
      });
      await page.route("**/tram/oslo/**", async (route) => {
        await hasAnswer;
        await route.abort();
      });
      await ride.click();
      await getLine(LATE_TEXT).waitFor();
      assert.deepEqual(await getPlaces(), places);
      await getSpoken(LATE_TEXT);
      answer();
      await getLine(FAILED_TEXT).waitFor();
      assert.deepEqual(await getPlaces(), places);
      await getSpoken(FAILED_TEXT);
      // It goes by itself.
      await getLine(line).waitFor({ timeout: 7000 });

      // The next press works again.
      await ride.click();
      await getLine(FAILED_TEXT).waitFor();
      await page.unroute("**/tram/oslo/**");
      await ride.click();
      await page.locator("main").getByText("Off to Oslo").waitFor();
      assert.equal(await getLine(FAILED_TEXT).count(), 0);
    });
  }
}

const getTram = () => page.evaluate(() => localStorage.getItem("tram"));
const rideButton = () => page.getByRole("button", { name: RIDE, disabled: false });

for (const [name, openAgain] of [
  [
    "a vote that failed",
    async () => {
      await page.route("**/votes", (route) => route.abort());
      await card("Leave it").click();
      await page.locator("main").getByText("Could not reach the server.").waitFor();
    },
  ],
  [
    "a rewind",
    async () => {
      await card("Leave it").click();
      await card("Rewind").click();
    },
  ],
]) {
  test(`an answer while the next trolley loads, and then ${name}: the trolley stays until the next press`, async () => {
    await openGame("/play");
    await rideButton().waitFor();
    const letGo = await holdRequests(page, "**/tram/oslo/**");
    await rideButton().click();
    await getLine(LATE_TEXT).waitFor();
    await openAgain();
    await rideButton().waitFor();
    const lateTexts = await getLine(LATE_TEXT).count();
    letGo();
    await page.waitForTimeout(1500);
    assert.equal(await page.locator("main").getByText("Off to Oslo").count(), 0);
    assert.equal(await getTram(), "istanbul");
    assert.equal(lateTexts, 0, "nobody waits for it any more");

    await rideButton().click();
    await page.locator("main").getByText("Off to Oslo").waitFor();
    assert.equal(await getTram(), "oslo");
  });
}

test("a new press after a rewind counts, also while the trolley of the old one still loads", async () => {
  await openGame("/play");
  await rideButton().waitFor();
  const letGo = await holdRequests(page, "**/tram/oslo/**");
  await rideButton().click();
  await card("Leave it").click();
  await card("Rewind").click();
  await rideButton().waitFor();
  await rideButton().click();
  await getLine(LATE_TEXT).waitFor();
  letGo();
  await page.locator("main").getByText("Off to Oslo").waitFor();
});
