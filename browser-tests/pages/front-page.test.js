// The front page: its button, how it shows before the app is there, its links, and the light and the dark mode.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vote } from "../../scripts/start-game.js";
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "../helpers/screens.js";
import { holdRequests } from "../helpers/steps.js";
import { openEmptyPage, card, openPage, origin, page } from "./player.js";

test("the front page knows the player's game, and its button keeps its place", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    await openPage("/", viewport);
    const button = page.locator('main a[href="/play"]');
    await page.waitForLoadState("networkidle");
    assert.equal(await button.innerText(), "Play");
    assert.deepEqual(await page.context().cookies(), []);
    const place = await button.boundingBox();

    const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
    for (const [index, text] of ["Continue at 2 of 2", "See your verdict"].entries()) {
      const { id, options } = dilemmas[index];
      const data = { optionId: options[0].id };
      await page.request.post(`${origin}/api/dilemmas/${id}/votes`, { data });
      const letGo = await holdRequests(page, "**/api/dilemmas");
      await page.reload();
      assert.equal(await button.innerText(), "Play", "while the server is slow");
      letGo();
      await page.getByRole("link", { name: text }).waitFor();
      assert.deepEqual(await button.boundingBox(), place, `${text} at ${viewport.width}px`);
      await page.unroute("**/api/dilemmas");
    }
    await button.click();
    await page.getByText("End of the line").waitFor();

    await page.route("**/api/dilemmas", (route) => route.abort());
    await page.goto(origin);
    await page.waitForLoadState("networkidle");
    assert.equal(await button.innerText(), "Play", "while the server is down");
    await page.context().close();
  }
});

test("the front page shows before the app is there, and nothing moves when the app takes over", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    await openEmptyPage({ viewport, colorScheme: "dark" });
    const errors = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    const letGo = await holdRequests(page, "**/assets/index-*.js");
    await page.goto(origin, { waitUntil: "commit" });
    const play = page.getByRole("link", { name: "Play", exact: true });
    await play.focus();
    await page.evaluate(() => document.fonts.ready);
    const getPlaces = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("header, h1, main a, li")].map((part) => {
          const { x, y, width, height } = part.getBoundingClientRect();
          return [x, y, width, height];
        }),
      );
    const before = await getPlaces();
    assert.equal(await page.locator(".scene-stage").count(), 0);

    letGo();
    await page.locator(".scene-stage").waitFor();
    await page.getByRole("button", { name: "Switch to day mode" }).waitFor();
    assert.deepEqual(await getPlaces(), before, `${viewport.width}px`);
    assert.ok(await play.evaluate((link) => link === document.activeElement));
    assert.deepEqual(errors, []);
    await page.context().close();
  }
});

test("the lines between the credits stand only between two parts, also where the parts wrap", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE, PHONE_ON_ITS_SIDE]) {
    await openPage("/", viewport);
    const parts = await page.locator("main footer p").evaluateAll((all) =>
      all.map((part) => {
        const { left, top } = part.getBoundingClientRect();
        return { left, top, hasLine: parseFloat(getComputedStyle(part).borderLeftWidth) > 0 };
      }),
    );
    assert.equal(parts.length, 4);
    for (const { left, top, hasLine } of parts) {
      const isFirstInRow = !parts.some((other) => other.top === top && other.left < left);
      assert.equal(hasLine, !isFirstInRow, `${viewport.width}px`);
    }
    await page.context().close();
  }
});

test("the front page says who made it, and the links leave the scene its size", async () => {
  await openPage("/", PHONE);
  const footer = page.locator("main footer");
  assert.match(await footer.innerText(), /Made by\s+Alp Işık/);
  const links = await footer.getByRole("link").evaluateAll((all) => all.map(({ href }) => href));
  assert.deepEqual(links, [
    "https://github.com/alp-isik/pull-the-lever",
    "https://neal.fun/absurd-trolley-problems/",
    "https://github.com/alp-isik/pull-the-lever#credits",
    `${origin}/privacy`,
    `${origin}/report`,
  ]);
  const { height } = await page.locator(".scene-box").boundingBox();
  assert.ok(height >= 168, `the scene is ${height}px high`);
});

test("an address with a slash at its end or in capitals is the same page, with the same buttons", async () => {
  await openPage("/");
  const tramButton = card("Change the trolley and the city");
  for (const path of ["/play/", "/PLAY"]) {
    await page.goto(`${origin}${path}`);
    await card(/Switch to (day|night) mode/).waitFor();
    assert.equal(await tramButton.count(), 1, path);
  }
  await page.goto(`${origin}/privacy/`);
  await card(/Switch to (day|night) mode/).waitFor();
  assert.equal(await tramButton.count(), 0, "a page without a scene");
});

test("the mode follows the system setting until the player picks one", async () => {
  await openPage("/");
  const getTheme = () => page.evaluate(() => document.documentElement.dataset.theme);
  assert.equal(await getTheme(), "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await card("Switch to day mode").waitFor();
  assert.equal(await getTheme(), "dark");

  await card("Switch to day mode").click();
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  assert.equal(await getTheme(), "light");
});

test("with the text of the browser at 200%, the front page never scrolls to the side", async () => {
  for (const viewport of [PHONE, SMALL_PHONE, LAPTOP]) {
    for (const standard of [24, 32]) {
      await openEmptyPage({ viewport });
      const devTools = await page.context().newCDPSession(page);
      await devTools.send("Page.setFontSizes", { fontSizes: { standard } });
      await page.goto(origin);
      await page.locator(".scene-stage").waitFor();
      const tooWide = await page
        .locator("main")
        .evaluate((main) => main.scrollWidth - main.clientWidth);
      assert.equal(tooWide, 0, `${viewport.width}px, font ${standard}px`);
      await page.context().close();
    }
  }
});

test("a player who is done can play again from the front page, and it asks first", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    await openPage("/", viewport);
    assert.equal(await card("Play again").count(), 0);
    const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
    for (const { id, options } of dilemmas) {
      const data = { optionId: options[0].id };
      await page.request.post(`${origin}/api/dilemmas/${id}/votes`, { data });
    }
    await page.reload();
    await card("Play again").click();
    await page.getByText("A new game deletes your answers from this one.").waitFor();
    await card("Cancel").click();
    assert.equal(await Vote.count(), 2);
    // Later than a double tap.
    await page.waitForTimeout(600);
    await card("Play again").click();
    await card("Delete and play again").click();
    await page.getByRole("heading", { name: "First question?" }).waitFor();
    assert.equal(await Vote.count(), 0);
    await page.context().close();
  }
});

test("a player can start over in the middle of a game, in the city of the front page", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    await openPage("/", viewport);
    assert.equal(await card("Start over").count(), 0);
    const [first] = await (await page.request.get(`${origin}/api/dilemmas`)).json();
    const data = { optionId: first.options[0].id };
    await page.request.post(`${origin}/api/dilemmas/${first.id}/votes`, { data });
    await page.reload();
    await card("Start over").waitFor();
    const getTram = () =>
      page.evaluate(() => sessionStorage.getItem("tram") ?? localStorage.getItem("tram"));
    const before = await getTram();
    await card("Change the trolley and the city").click();
    await page.waitForFunction(
      (old) => (sessionStorage.getItem("tram") ?? localStorage.getItem("tram")) !== old,
      before,
    );
    const picked = await getTram();
    await card("Start over").click();
    await card("Delete and start over").click();
    await page.getByRole("heading", { name: "First question?" }).waitFor();
    assert.equal(await Vote.count(), 0);
    assert.equal(await getTram(), picked);
    await page.context().close();
  }
});
