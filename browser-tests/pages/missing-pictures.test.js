// Pictures that do not load, because the line is gone for a moment: no broken icon shows, each picture comes by itself
// when it can, and after a flip of the theme switch the scene keeps its light until it has the pictures of the other.
import assert from "node:assert/strict";
import { test } from "node:test";
import { getBackdrop } from "../../client/src/components/scene/land/backdrops.js";
import { waitForPictures } from "../../scripts/start-game.js";
import { PHONE } from "../helpers/screens.js";
import { holdRequests } from "../helpers/steps.js";
import { card, openPage, origin, page } from "./player.js";

const PICTURES = "**/*.webp";
const TILE = ".scene-backdrop .scene-tile:not(.is-mirrored)";

// The addresses that loaded, and those whose last request failed.
let loaded;
let failed;

// Every picture of the page: { address, isSeen, isPainted }. isPainted: in the styles, as a background or a rim. Without
// its picture that is an empty field, and never a broken icon.
function getPictures() {
  return page.evaluate(() => {
    const toAddress = (url) => new URL(url, document.baseURI).href;
    const images = [...document.querySelectorAll("img[src], image[href]")].map((image) => ({
      address: toAddress(image.getAttribute("href") ?? image.getAttribute("src")),
      isSeen: getComputedStyle(image).visibility === "visible",
      isPainted: false,
    }));
    const painted = [...document.querySelectorAll("*")].flatMap((part) => {
      const { backgroundImage, borderImageSource } = getComputedStyle(part);
      const urls = `${backgroundImage} ${borderImageSource}`.matchAll(/url\("(http[^"]+)"\)/g);
      return part.checkVisibility()
        ? [...urls].map(([, address]) => ({ address, isSeen: true, isPainted: true }))
        : [];
    });
    return [...images, ...painted];
  });
}

// A sign or an answer has its colors under the painted rim, so it looks whole without it.
const isRim = (address) => /\/(answer|picked|sign)-[^/]+$/.test(address);

async function getBrokenIcons() {
  const pictures = await getPictures();
  return pictures.filter(
    ({ address, isSeen, isPainted }) => isSeen && !isPainted && failed.has(address),
  );
}

async function getEmptyFields() {
  const pictures = await getPictures();
  return pictures.filter(
    ({ address, isPainted }) => isPainted && failed.has(address) && !isRim(address),
  );
}

async function waitForAllPictures() {
  const getMissing = async () => {
    const pictures = await getPictures();
    return pictures.filter(({ address, isSeen }) => !isSeen || failed.has(address));
  };
  const end = Date.now() + 10000;
  let missing = await getMissing();
  while (missing.length > 0 && Date.now() < end) {
    await page.waitForTimeout(100);
    missing = await getMissing();
  }
  assert.deepEqual(missing, []);
}

// colorScheme: the theme of the page at the start.
async function openGame({ viewport, colorScheme = "light" } = {}) {
  await openPage("/privacy", viewport);
  await page.addInitScript(() => localStorage.setItem("tram", "oslo"));
  // Less motion, so two pictures of the same page are the same.
  await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
  loaded = new Set();
  failed = new Set();
  page.on("requestfailed", (request) => failed.add(request.url()));
  page.on("requestfinished", (request) => {
    loaded.add(request.url());
    failed.delete(request.url());
  });
  await page.goto(`${origin}/play`);
  await waitForPictures(page);
}

// mode: "day" or "night".
const hasLight = ([tile, mode]) =>
  getComputedStyle(document.querySelector(tile)).backgroundImage.includes(`/${mode}-1`);

// From now on no new picture loads. The browser has the others already, but a test that changes requests turns its
// cache off.
function stopPictures() {
  return page.route(PICTURES, (route) =>
    loaded.has(route.request().url()) ? route.continue() : route.abort(),
  );
}

// How much a color may differ: too little for an eye, and the soft edges of a scene are not painted twice the same.
const SAME_COLOR = 8;

// The biggest difference between two pictures, from 0 to 255.
function compare(pictures) {
  return page.evaluate(
    async (files) => {
      const [before, now] = await Promise.all(
        files.map(async (file) => {
          const bytes = Uint8Array.from(atob(file), (letter) => letter.charCodeAt(0));
          const picture = await createImageBitmap(new Blob([bytes]));
          const context = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
          context.drawImage(picture, 0, 0);
          return context.getImageData(0, 0, picture.width, picture.height).data;
        }),
      );
      return before.reduce((most, color, index) => Math.max(most, Math.abs(color - now[index])), 0);
    },
    pictures.map((picture) => picture.toString("base64")),
  );
}

// Some paint comes a moment after its picture.
async function waitForSameLook(picture, part) {
  let difference = Infinity;
  for (let tries = 0; tries < 10 && difference > SAME_COLOR; tries += 1) {
    difference = await compare([picture, await takePicture(part)]);
  }
  assert.ok(difference <= SAME_COLOR, `a color differs by ${difference}`);
}

// part: a locator, or the whole page.
async function takePicture(part = page) {
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  return part.screenshot();
}

test("pictures that fail at the first answer show no broken icon, and come by themselves", async () => {
  for (const viewport of [undefined, PHONE]) {
    await openGame({ viewport });
    await stopPictures();
    await card(/Leave it/).click();
    await card(/Next dilemma/).waitFor();
    assert.ok(failed.size > 10, `${failed.size} pictures failed`);
    assert.deepEqual(await getBrokenIcons(), []);

    await page.unroute(PICTURES);
    await waitForAllPictures();
    await page.context().close();
  }
});

test("at the next vote the trolley waits for the pictures that failed before", async () => {
  await openGame();
  await stopPictures();
  await card(/Leave it/).click();
  await card(/Next dilemma/).waitFor();
  await page.unroute(PICTURES);
  const letGo = await holdRequests(page, PICTURES);
  await card(/Next dilemma/).click();
  await page.getByText("Second question?").waitFor();
  await card(/Leave it/).click();
  await page.waitForTimeout(2500);
  assert.equal(await card(/See your verdict/).isVisible(), false);
  letGo();
  await card(/See your verdict/).waitFor();
  await waitForAllPictures();
});

test("the photo at the end shows whole when the line is back", async () => {
  const answerAll = async () => {
    await card(/Leave it/).click();
    await card(/Next dilemma/).click();
    await card(/Leave it/).click();
    await card(/See your verdict/).waitFor();
  };
  await openGame();
  await answerAll();
  await card(/See your verdict/).click();
  await page.locator(".photo canvas").waitFor();
  const whole = await takePicture(page.locator(".photo"));
  await page.context().close();

  await openGame();
  await page.route(`**/${getBackdrop("countryside")}/**`, (route) => route.abort());
  await page.route("**/dolls/untied/**", (route) => route.abort());
  await answerAll();
  await card(/See your verdict/).click();
  await page.locator(".photo canvas").waitFor();
  const land = `/${getBackdrop("countryside")}/`;
  assert.ok(
    [...failed].some((address) => address.includes(land)),
    "the land did not load",
  );
  assert.deepEqual(await getBrokenIcons(), []);
  await page.unroute(`**/${getBackdrop("countryside")}/**`);
  await page.unroute("**/dolls/untied/**");
  await waitForAllPictures();
  await waitForSameLook(whole, page.locator(".photo"));
});

for (const [colorScheme, pageColor, light, newLight] of [
  ["light", "rgb(20, 20, 20)", "day", "night"],
  ["dark", "rgb(246, 246, 246)", "night", "day"],
]) {
  test(`a flip to the ${newLight} without a line keeps the pictures of the ${light} until the others are there`, async () => {
    await openGame({ colorScheme });
    await card(/Switch to/).click();
    await page.waitForFunction(hasLight, [TILE, newLight]);
    await page.waitForTimeout(500);
    const turned = await takePicture();
    await page.context().close();

    await openGame({ colorScheme });
    await page.context().setOffline(true);
    await card(/Switch to/).click();
    await page.waitForTimeout(500);
    assert.equal(
      await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
      pageColor,
    );
    assert.equal(await page.evaluate(hasLight, [TILE, light]), true);
    assert.ok(failed.size > 5, `${failed.size} pictures failed`);
    assert.deepEqual(await getBrokenIcons(), []);
    assert.deepEqual(await getEmptyFields(), []);

    await page.context().setOffline(false);
    await page.waitForFunction(hasLight, [TILE, newLight]);
    await waitForAllPictures();
    await waitForSameLook(turned);
  });
}
