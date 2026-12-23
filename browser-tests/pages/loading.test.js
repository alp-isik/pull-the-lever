// How a page opens: where the focus and the scroll go, what the Play page asks for before the app is there, and a
// server that is slow, down or not ours.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeFriendPath } from "../../client/src/components/friend/friendLink.js";
import { pagePaths } from "../../shared/pagePaths.js";
import { PHONE } from "../helpers/screens.js";
import { holdRequests } from "../helpers/steps.js";
import {
  browser,
  card,
  getFocusedText,
  getSeenText,
  openPage,
  origin,
  page,
  waitForFocus,
} from "./player.js";

const getScroll = () => page.evaluate(() => document.querySelector("main").scrollTop);

test("a link opens a page at its top, with the focus on its heading", async () => {
  await openPage("/", { width: 390, height: 500 });
  await page.getByRole("link", { name: "Something broken?" }).click();
  await waitForFocus("Something broken?");
  assert.equal(await getScroll(), 0);

  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await waitForFocus("Would you pull the lever?");
  // This page has no heading until the dilemmas have loaded.
  const letGo = await holdRequests(page, "**/api/dilemmas");
  await page.getByRole("link", { name: "Play" }).click();
  await page.getByText("Loading the tracks…").waitFor();
  letGo();
  await waitForFocus("First question?");
});

test("after a Try again that works, the focus is on the heading", async () => {
  await openPage("/");
  await page.route("**/api/dilemmas", (route) => route.abort());
  await page.goto(`${origin}/play`);
  await page.getByText("Could not reach the server.").first().waitFor();
  await page.unroute("**/api/dilemmas");
  await card("Try again").press("Enter");
  await waitForFocus("First question?");
});

test("an answer that is not from our server shows the error, not a white page", async () => {
  await openPage("/");
  await page.route("**/api/dilemmas", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Welcome to our hotel</h1>" }),
  );
  await page.goto(`${origin}/play`);
  await card("Try again").waitFor();
  assert.match(await page.locator("main").innerText(), /Could not reach the server/);
});

// The host answers for the server while that is down or starts again: JSON, but not ours.
test("a server that is down behind its host shows the error on every page that loads something", async () => {
  await openPage("/");
  await page.route("**/api/**", (route) =>
    route.fulfill({
      status: 502,
      json: { status: "error", message: "Application failed to respond" },
    }),
  );
  const seenError = getSeenText("Could not reach the server.");
  const friendLink = makeFriendPath("ask", new Map([["classic", 1]]));
  for (const path of ["/play", friendLink]) {
    await page.goto(`${origin}${path}`);
    await seenError.waitFor();
    await card("Try again").waitFor();
  }
  await page.goto(`${origin}/suggest`);
  await page.getByLabel("Your idea").fill("My cat, or five cats?");
  await card("Send it").click();
  await seenError.waitFor();
});

// What a page has loaded over the network, as { url, isBeforeApp }. The app runs when the browser has read the page to
// its end (domInteractive), and early.js runs before that.
// The browser itself says it. A test that holds the app back with page.route also turns the cache of the browser off:
// a picture that has left its memory by the time the app shows it then loads again, which never happens to a player.
function getLoads(player) {
  return player.evaluate(() => {
    const [{ domInteractive }] = performance.getEntriesByType("navigation");
    return performance
      .getEntriesByType("resource")
      .filter(({ transferSize }) => transferSize > 0)
      .map(({ name, startTime }) => ({ url: name, isBeforeApp: startTime < domInteractive }));
  });
}

// The system's color mode, the saved one, the saved tram, and the backdrop that belongs to them. A player
// without a saved tram gets a random one.
for (const { system, saved, tram, backdrop } of [
  { system: "light", saved: null, tram: "lisbon", backdrop: "lisbon/day-1" },
  { system: "dark", saved: null, tram: "lisbon", backdrop: "lisbon/night-1" },
  { system: "light", saved: "dark", tram: "lisbon", backdrop: "lisbon/night-1" },
  { system: "light", saved: null, tram: "oslo", backdrop: "oslo/day-1" },
  { system: "dark", saved: null, tram: "oslo", backdrop: "oslo/night-1" },
  { system: "light", saved: null, tram: null, backdrop: "[a-z]+/day-1" },
]) {
  test(`a ${system} system, saved mode ${saved ?? "none"}, ${tram ?? "no"} tram: the dilemmas and ${backdrop} load once, before the app`, async () => {
    await openPage("/");
    const context = await browser.newContext({ colorScheme: system });
    await context.addInitScript(
      ([theme, tram]) => {
        if (theme) {
          localStorage.setItem("theme", theme);
        }
        if (tram) {
          localStorage.setItem("tram", tram);
        }
      },
      [saved, tram],
    );
    const player = await context.newPage();
    const messages = [];
    player.on("console", (message) => messages.push(message.text()));
    await player.goto(`${origin}/play`);
    await player.getByText("First question?").waitFor();
    await player.waitForLoadState("networkidle");
    const loads = await getLoads(player);
    const loadedBackdrops = loads.filter(({ url }) => url.includes("/backdrops/"));
    for (const loaded of [
      loads.filter(({ url }) => url.endsWith("/api/dilemmas")),
      loadedBackdrops,
    ]) {
      assert.deepEqual(
        loaded.map(({ isBeforeApp }) => isBeforeApp),
        [true],
      );
    }
    assert.match(loadedBackdrops[0].url, new RegExp(`/backdrops/${backdrop}-`));
    assert.deepEqual(messages, []);
    await context.close();
  });
}

test("the early request for the dilemmas fails: the app asks again and the game starts", async () => {
  await openPage("/");
  let requestCount = 0;
  await page.route("**/api/dilemmas", (route) => {
    requestCount += 1;
    return requestCount === 1 ? route.abort() : route.continue();
  });
  await page.goto(`${origin}/play`);
  await page.getByText("First question?").waitFor();
  assert.equal(requestCount, 2);
});

test("a page that breaks says so, and shows a way on", async () => {
  await openPage("/");
  await page.route("**/api/dilemmas", (route) =>
    route.fulfill({ json: [{ id: 1, pickedOptionId: null, options: [] }] }),
  );
  await page.getByRole("link", { name: "Play" }).click();
  await waitForFocus("The trolley is off the rails.");
  await page.unroute("**/api/dilemmas");
  await card("Load it again").click();
  await page.getByText("First question?").waitFor();
});

test("a slow vote says that it is being saved, and a vote without an answer ends", async () => {
  await openPage("/play");
  const letGo = await holdRequests(page, "**/votes");
  await card(/Pull it/).click();
  await page.getByText("Saving your vote…").first().waitFor();
  letGo();
  await card(/Next dilemma/).waitFor({ timeout: 1000 });
  assert.equal(await page.locator("main").getByText("Saving your vote…").count(), 0);

  await card(/Next dilemma/).click();
  await page.unroute("**/votes");
  await page.route("**/votes", () => {});
  await card(/Leave it/).click();
  const error = page.locator("main").getByText("Could not reach the server.");
  await error.waitFor({ timeout: 20000 });
  assert.equal(await card(/Leave it/).getAttribute("aria-disabled"), "false");
});

test("when the answer to a vote gets lost, the pick that the page asks for again counts", async () => {
  await openPage("/play");
  await card(/Pull it/).click();
  await card(/Next dilemma/).click();
  await page.getByText("Second question?").waitFor();
  // The server saves the vote, and the player never hears of it.
  await page.route("**/votes", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await card(/Leave it/).click();
  await page.locator("main").getByText("Could not reach the server.").waitFor();
  await page.unroute("**/votes");
  await card(/Pull it/).click();
  await card(/See your verdict/).waitFor();
  assert.match(await card(/Pull it/).innerText(), /YOUR PICK/i);
  assert.equal(await page.getByText("You answered this one before").count(), 0);
  const summary = await page.request.get(`${origin}/api/players/me/summary`);
  const { picks } = await summary.json();
  assert.deepEqual(
    picks.map(({ pickedPosition }) => pickedPosition),
    [1, 1],
  );
});

test("a tap on a new dilemma counts at once, and the tram arrives first", async () => {
  await openPage("/play", PHONE);
  await card(/Pull it/).click();
  await card(/Next dilemma/).click();
  await page.getByText("Second question?").waitFor();
  const voteAnswer = page.waitForResponse("**/votes");
  await card(/Leave it/).click();
  await page.getByText("Your pick", { exact: true }).waitFor({ timeout: 200 });
  assert.equal((await voteAnswer).status(), 200);
  // The player is still on his way with the tram: the dolls look at him, and the hit comes later.
  const dolls = page.locator('.scene-round .scene-dolls[data-side="top"]');
  assert.equal(await dolls.getAttribute("data-face"), "looking");
  assert.equal(await card(/See your verdict/).isVisible(), false);
  await card(/See your verdict/).waitFor();
});

test("a player who leaves during a vote on a removed dilemma stays on the other page", async () => {
  await openPage("/play");
  let letGo;
  const isHeld = new Promise((resolve) => (letGo = resolve));
  await page.route("**/votes", async (route) => {
    await isHeld;
    await route.fulfill({ status: 404, json: { error: "This dilemma is no longer in the game." } });
  });
  await card(/Pull it/).click();
  await page.getByText("Your pick", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await waitForFocus("Would you pull the lever?");
  await page.getByRole("link", { name: "Suggest a dilemma" }).focus();
  const answered = page.waitForResponse("**/votes");
  letGo();
  await answered;
  await page.waitForTimeout(200);
  assert.equal(await getFocusedText(), "Suggest a dilemma");
});

test("each page has its own title and description before the app is there", async () => {
  await openPage("/");
  const addresses = [...Object.values(pagePaths), "/nope"];
  const descriptions = new Set();
  for (const address of addresses) {
    const html = await (await page.request.get(`${origin}${address}`)).text();
    const [, title] = html.match(/<title>([^<]+)<\/title>/);
    descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)[1]);
    await page.goto(`${origin}${address}`);
    await page.locator("main h1").first().waitFor();
    assert.equal(await page.title(), title, address);
  }
  assert.equal(descriptions.size, addresses.length);
});
