// Check in Chrome what happens around the game: a link to another page, a server that is slow, down or
// not ours, what the Play page asks for before the app is there, a browser without cookies, the button
// of the front page, playing again, sharing the verdict, the forms while they send, and the admin page. It uses a fresh database in memory.
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import {
  ADMIN_PASSWORD,
  createDilemma,
  sequelize,
  startGame,
  stopGame,
  Vote,
} from "../start-game.js";

const PHONE = { width: 390, height: 844 };
const SMALL_PHONE = { width: 320, height: 568 };
const LAPTOP = { width: 1280, height: 800 };

let browser;
let origin;
let page;

before(async () => {
  ({ browser, origin } = await startGame());
});

afterEach(() => page.context().close());

after(stopGame);

// A new player, with two dilemmas in the game.
async function openPage(path, viewport = LAPTOP) {
  await sequelize.sync({ force: true });
  const tracks = [
    { trackLabel: "5 people", peopleOnTrack: 5 },
    { trackLabel: "1 person", peopleOnTrack: 1 },
  ];
  await createDilemma("First question?", ...tracks);
  await createDilemma("Second question?", ...tracks);
  const context = await browser.newContext({ viewport, colorScheme: "light" });
  page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(`${origin}${path}`);
}

// Holds back the answers to a path until the test calls the function that comes back.
async function holdAnswers(path) {
  let letGo;
  const isFree = new Promise((resolve) => {
    letGo = resolve;
  });
  await page.route(path, async (route) => {
    await isFree;
    await route.continue();
  });
  return letGo;
}

async function waitForFocus(text) {
  await page.waitForFunction(
    (expected) =>
      document.activeElement.tagName === "H1" && document.activeElement.textContent === expected,
    text,
  );
}

const getScroll = () => page.evaluate(() => document.querySelector("main").scrollTop);
const card = (name) => page.getByRole("button", { name });
// A text on the page that a player sees: not the unseen copies that keep the room for it, and not what
// only screen readers get.
const getSeenText = (text) => page.locator("main").getByText(text).filter({ visible: true });

test("a link opens a page at its top, with the focus on its heading", async () => {
  await openPage("/", { width: 390, height: 500 });
  await page.getByRole("link", { name: "Something broken?" }).click();
  await waitForFocus("Something broken?");
  assert.equal(await getScroll(), 0);

  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await waitForFocus("Would you pull the lever?");
  // This page has no heading until the dilemmas have loaded.
  const letGo = await holdAnswers("**/api/dilemmas");
  await page.getByRole("link", { name: "Play" }).click();
  await page.getByText("Loading the tracks…").waitFor();
  letGo();
  await waitForFocus("First question?");
});

test("the front page knows the player's game, and its button keeps its place", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    await openPage("/", viewport);
    const button = page.locator('main a[href="/play"]');
    await page.waitForLoadState("networkidle");
    assert.equal(await button.innerText(), "Play");
    assert.deepEqual(await page.context().cookies(), []);
    const place = await button.boundingBox();

    const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
    for (const [index, text] of ["Continue (1 of 2)", "See your verdict"].entries()) {
      const { id, options } = dilemmas[index];
      const data = { optionId: options[0].id };
      await page.request.post(`${origin}/api/dilemmas/${id}/votes`, { data });
      const letGo = await holdAnswers("**/api/dilemmas");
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
    if (viewport !== SMALL_PHONE) {
      await page.context().close();
    }
  }
});

test("the front page shows before the app is there, and nothing moves when the app takes over", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    const context = await browser.newContext({ viewport, colorScheme: "dark" });
    page = await context.newPage();
    const errors = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    const letGo = await holdAnswers("**/assets/index-*.js");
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
    await page.getByRole("button", { name: "Switch to light mode" }).waitFor();
    assert.deepEqual(await getPlaces(), before, `${viewport.width}px`);
    assert.ok(await play.evaluate((link) => link === document.activeElement));
    assert.deepEqual(errors, []);
    if (viewport !== SMALL_PHONE) {
      await context.close();
    }
  }
});

test("the front page says who made it, and the links leave the scene its size", async () => {
  await openPage("/", PHONE);
  const footer = page.locator("main footer");
  assert.match(await footer.innerText(), /Made by Alp Işık/);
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
    const urls = [];
    player.on("console", (message) => messages.push(message.text()));
    player.on("request", (request) => urls.push(request.url()));
    // The app waits until both requests are out.
    await player.route("**/assets/index-*.js", async (route) => {
      await player.waitForFunction(() => globalThis.earlyDilemmas);
      assert.equal(urls.filter((url) => /api\/dilemmas|backdrops/.test(url)).length, 2);
      await route.continue();
    });
    await player.goto(`${origin}/play`);
    await player.getByText("First question?").waitFor();
    await player.waitForLoadState("networkidle");
    assert.equal(urls.filter((url) => url.endsWith("/api/dilemmas")).length, 1);
    const loadedBackdrops = urls.filter((url) => url.includes("/backdrops/"));
    assert.equal(loadedBackdrops.length, 1);
    assert.match(loadedBackdrops[0], new RegExp(`/backdrops/${backdrop}-`));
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
  const letGo = await holdAnswers("**/votes");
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

test("a tap on a new dilemma counts at once, and the tram arrives first", async () => {
  await openPage("/play", PHONE);
  await card(/Pull it/).click();
  await card(/Next dilemma/).click();
  await page.getByText("Second question?").waitFor();
  const voteAnswer = page.waitForResponse("**/votes");
  await card(/Leave it/).click();
  await page.getByText("Your pick", { exact: true }).waitFor({ timeout: 200 });
  assert.equal((await voteAnswer).status(), 200);
  // The drive here takes 1.9 seconds, and the hit comes after it.
  const dolls = page.locator('.scene-round .scene-dolls[data-side="top"]');
  assert.equal(await dolls.getAttribute("data-face"), "calm");
  assert.equal(await card(/See your results/).isVisible(), false);
  await card(/See your results/).waitFor();
});

test("without cookies, the end screen says why there is no verdict", async () => {
  await openPage("/play");
  await card(/Pull it/).click();
  await card(/Next dilemma/).click();
  await card(/Pull it/).click();
  await card(/See your results/).waitFor();
  await page.context().clearCookies();
  await card(/See your results/).press("Enter");
  await waitForFocus("No verdict this time.");
  assert.match(await page.locator("main").innerText(), /Allow cookies for this site/);
  // Nothing of this player is on the server, so there is nothing to ask.
  await playAgain().click();
  await waitForFocus("First question?");
});

// Votes on every dilemma without the page, and opens the end screen.
async function openEndScreen(viewport) {
  await openPage("/", viewport);
  const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  for (const { id, options } of dilemmas) {
    const data = { optionId: options[0].id };
    await page.request.post(`${origin}/api/dilemmas/${id}/votes`, { data });
  }
  await page.goto(`${origin}/play`);
  await playAgain().waitFor();
}

// Exact, or it also finds "Delete and play again".
const playAgain = () => page.getByRole("button", { name: "Play again", exact: true });
const getFocusedText = () => page.evaluate(() => document.activeElement.innerText);

test("Play again asks first, deletes the answers and starts with another tram", async () => {
  await openEndScreen();
  const getTram = () => page.evaluate(() => localStorage.getItem("tram"));
  const oldTram = await getTram();

  await playAgain().press("Enter");
  assert.equal(await getFocusedText(), "Cancel");
  await page.keyboard.press("Escape");
  assert.equal(await getFocusedText(), "Play again");
  assert.equal(await Vote.count(), 2);

  await page.keyboard.press("Enter");
  let deletes = 0;
  page.on("request", (request) => {
    deletes += request.method() === "DELETE" ? 1 : 0;
  });
  const letGo = await holdAnswers("**/api/players/me");
  await card("Delete and play again").dblclick();
  await card("Deleting…").waitFor();
  letGo();
  await waitForFocus("First question?");
  assert.equal(deletes, 1);
  assert.equal(await Vote.count(), 0);
  assert.deepEqual(await page.context().cookies(), []);
  assert.notEqual(await getTram(), oldTram);
  const lastDilemma = await page.evaluate(() => sessionStorage.getItem("lastDilemma"));
  assert.equal(JSON.parse(lastDilemma).number, 1);

  await card(/Pull it/).click();
  await card(/Next dilemma/).waitFor();
  assert.match(await page.locator("main").innerText(), /You are the first to answer this one/);
  assert.equal(await Vote.count(), 1);
});

test("the three numbers show only when a dilemma has 5 votes", async () => {
  await openEndScreen();
  const main = page.locator("main");
  assert.match(await main.innerText(), /You are one of the first players/);
  assert.equal(await main.getByText("Mainstream", { exact: true }).count(), 0);

  const [{ dilemmaId, optionId }] = await Vote.findAll({ raw: true });
  const addVotes = (players) =>
    Vote.bulkCreate(players.map((playerId) => ({ playerId, dilemmaId, optionId })));
  await addVotes(["other-1", "other-2", "other-3"]);
  await page.reload();
  await playAgain().waitFor();
  assert.equal(await main.getByText("Mainstream", { exact: true }).count(), 0, "with 4 votes");

  await addVotes(["other-4"]);
  await page.reload();
  await main.getByText("Mainstream", { exact: true }).waitFor();
  assert.match(await main.innerText(), /1 of your picks has fewer than 5 votes/);
});

// The player of openEndScreen has only 2 answers, so the verdict has no title and no lines.
test("sharing opens the share menu of the device, and a closed menu is not an error", async () => {
  await openEndScreen();
  await page.evaluate(() => {
    window.shared = [];
    window.shareError = null;
    // Chrome on Linux has no share menu, so the test brings all of it.
    navigator.canShare = ({ files }) => files.every(({ type }) => type === "image/jpeg");
    navigator.share = async ({ files, ...data }) => {
      window.shared.push({ ...data, files: files.map(({ name, type }) => ({ name, type })) });
      if (window.shareError) {
        throw new DOMException("", window.shareError);
      }
    };
    navigator.clipboard.writeText = async (text) => {
      window.copied = text;
    };
  });
  // The button looks for the menu when it is drawn, so leave the end screen and come back.
  await page.getByRole("link", { name: "What we save" }).click();
  await waitForFocus("What we save");
  await page.goBack();
  const share = card("Share the photo");
  await share.click();
  await page.waitForFunction(() => window.shared.length === 1);
  assert.deepEqual(await page.evaluate(() => window.shared), [
    {
      text: "I played Pull the Lever.",
      url: origin,
      files: [{ name: "pull-the-lever.jpg", type: "image/jpeg" }],
    },
  ]);

  for (const [index, error] of ["AbortError", "InvalidStateError"].entries()) {
    await page.evaluate((name) => (window.shareError = name), error);
    await share.click();
    await page.waitForFunction((count) => window.shared.length === count, index + 2);
    await share.waitFor();
    assert.equal(await page.evaluate(() => window.copied), undefined, error);
    assert.equal(
      await page
        .locator("main")
        .getByText(/saved|[Cc]opied|Could not/)
        .count(),
      0,
      error,
    );
  }

  // The browser does not open the menu: the picture is saved, and the text is copied.
  await page.evaluate(() => (window.shareError = "NotAllowedError"));
  const download = page.waitForEvent("download");
  await share.click();
  assert.equal((await download).suggestedFilename(), "pull-the-lever.jpg");
  await page.locator("main").getByText("Photo saved, text copied.").waitFor();
  assert.equal(await page.evaluate(() => window.copied), `I played Pull the Lever.\n${origin}`);
});

test("without a share menu for pictures, the photo is saved, and the text goes to the clipboard, or into a field", async () => {
  await openPage("/");
  await page.route("**/api/players/me/summary", async (route) => {
    const response = await route.fetch();
    const pick = {
      ...{ key: null, dilemmaText: "?", pickedText: "Pull it", pickedPosition: 1 },
      ...{ trackLabel: "1 person", peopleOnTrack: 1 },
    };
    const numbers = { agreePercent: 100, agreeVotes: 1, totalVotes: 1, category: "notEnoughData" };
    const picks = [1, 2, 3, 4, 5].map((dilemmaId) => ({ dilemmaId, ...pick, ...numbers }));
    const counts = { mainstream: 0, closeCall: 0, hotTake: 0, notEnoughData: 5 };
    await route.fulfill({ json: { ...(await response.json()), answered: 5, counts, picks } });
  });
  const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  await page.route("**/api/dilemmas", (route) =>
    route.fulfill({
      json: dilemmas.map((item) => ({ ...item, pickedOptionId: item.options[0].id })),
    }),
  );
  await page.addInitScript(() => {
    delete Navigator.prototype.canShare;
    navigator.clipboard.writeText = async (text) => {
      if (window.isBlocked) {
        throw new DOMException("", "NotAllowedError");
      }
      window.copied = text;
    };
  });
  await page.goto(`${origin}/play`);
  const text = [
    "My Pull the Lever verdict: Full-time lever puller.",
    "5 dilemmas, 5 pulls. The lever needs some oil.",
    origin,
  ].join("\n");
  const save = card("Save the photo");
  await Promise.all([page.waitForEvent("download"), save.click()]);
  await page.locator("main").getByText("Photo saved, text copied. Paste both in a chat.").waitFor();
  assert.equal(await page.evaluate(() => window.copied), text);

  await page.evaluate(() => (window.isBlocked = true));
  await save.click();
  assert.equal(await page.getByLabel("Could not copy the text.").inputValue(), text);

  // A picture in the photo does not load: the text goes out alone.
  await page.evaluate(() => {
    window.isBlocked = false;
    window.Image = class {
      set src(url) {
        setTimeout(() => this.onerror(new Event("error")));
      }
    };
  });
  await save.click();
  await page.locator("main").getByText("Copied. Paste it in a chat.").waitFor();
});

test("What we save opens from the front page and from the end screen", async () => {
  await openEndScreen();
  await page.getByRole("link", { name: "What we save" }).click();
  await waitForFocus("What we save");
  await page.goBack();
  await playAgain().waitFor();

  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.getByRole("link", { name: "What we save" }).click();
  await waitForFocus("What we save");
});

const deleteMyAnswers = () => page.getByRole("button", { name: "Delete my answers" });

test("What we save deletes the answers of a player in the middle of a game", async () => {
  await openPage("/");
  const [{ id, options }] = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  const data = { optionId: options[0].id };
  await page.request.post(`${origin}/api/dilemmas/${id}/votes`, { data });
  await page.reload();
  await page.getByRole("link", { name: "Continue (1 of 2)" }).waitFor();
  await page.getByRole("link", { name: "What we save" }).click();

  await deleteMyAnswers().press("Enter");
  assert.equal(await getFocusedText(), "Cancel");
  await page.keyboard.press("Escape");
  assert.equal(await getFocusedText(), "Delete my answers");
  assert.equal(await Vote.count(), 1);

  await page.route("**/api/players/me", (route) => route.abort());
  await page.keyboard.press("Enter");
  await card("Delete them").click();
  await page.locator("main").getByText("Could not reach the server.").waitFor();
  assert.equal(await Vote.count(), 1);

  await page.unroute("**/api/players/me");
  await card("Delete them").click();
  await page.locator("main").getByText("Your answers are deleted.").waitFor();
  assert.equal(await getFocusedText(), "Delete my answers");
  assert.equal(await Vote.count(), 0);
  assert.deepEqual(await page.context().cookies(), []);

  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.getByRole("link", { name: "Play", exact: true }).waitFor();
});

test("What we save: a player without answers can press the button too", async () => {
  await openPage("/privacy", PHONE);
  await deleteMyAnswers().click();
  await card("Delete them").click();
  await page.locator("main").getByText("Your answers are deleted.").waitFor();
});

test("a Play again that fails keeps the answers, and works at the next try", async () => {
  await openEndScreen();
  await page.route("**/api/players/me", (route) => route.abort());
  await playAgain().click();
  await card("Delete and play again").click();
  await page.locator("main").getByText("Could not reach the server.").waitFor();
  assert.equal(await getFocusedText(), "Delete and play again");
  assert.equal(await Vote.count(), 2);

  await page.unroute("**/api/players/me");
  await card("Delete and play again").click();
  await waitForFocus("First question?");
  assert.equal(await Vote.count(), 0);
});

test("a double click on Play again deletes nothing, and its question moves nothing", async () => {
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    await openEndScreen(viewport);
    const report = page.getByRole("link", { name: "Something broken?" });
    await playAgain().scrollIntoViewIfNeeded();
    const before = await report.boundingBox();
    await playAgain().dblclick();
    await page.waitForTimeout(300);
    assert.equal(await Vote.count(), 2, `${viewport.width}px`);
    if (await playAgain().isVisible()) {
      await playAgain().click();
    }
    await card("Delete and play again").waitFor();
    assert.deepEqual(await report.boundingBox(), before, `${viewport.width}px`);
    if (viewport !== SMALL_PHONE) {
      await page.context().close();
    }
  }
});

test("a player who leaves while Play again deletes stays on the other page", async () => {
  await openEndScreen();
  const letGo = await holdAnswers("**/api/players/me");
  await playAgain().click();
  await card("Delete and play again").click();
  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await waitForFocus("Would you pull the lever?");
  await page.getByRole("link", { name: "Suggest a dilemma" }).focus();
  const deleted = page.waitForResponse("**/api/players/me");
  letGo();
  await deleted;
  await page.waitForTimeout(200);
  assert.equal(await getFocusedText(), "Suggest a dilemma");
});

test("a form takes no typing while it sends", async () => {
  await openPage("/suggest");
  const letGo = await holdAnswers("**/api/suggestions");
  const field = page.getByLabel("Your idea");
  await field.fill("My cat");
  await card("Send it").click();
  await card("Sending…").waitFor();
  await field.focus();
  await page.keyboard.type(" and my dog");
  assert.equal(await field.inputValue(), "My cat");
  letGo();
  await getSeenText("Thanks! Your idea is on its way.").waitFor();
});

// The two pages with the same form: its path, the name of its field, where it sends the text, and its thanks.
const TEXT_FORMS = [
  ["/suggest", "Your idea", "**/api/suggestions", "Thanks! Your idea is on its way."],
  ["/report", "The problem", "**/api/reports", "Thanks! Your report is on its way."],
];

test("a text that was not sent is still there when the player comes back, until it is sent", async () => {
  for (const [path, label, , thanks] of TEXT_FORMS) {
    await openPage(path);
    const field = page.getByLabel(label);
    const leaveAndComeBack = async () => {
      await page.getByRole("link", { name: "Pull the Lever" }).click();
      await waitForFocus("Would you pull the lever?");
      await page.goBack();
      await field.waitFor();
    };
    await field.fill("My cat");
    await leaveAndComeBack();
    assert.equal(await field.inputValue(), "My cat", path);
    await page.reload();
    assert.equal(await field.inputValue(), "My cat", `${path} after a reload`);
    // The other form has a text of its own.
    const [otherPath, otherLabel] = TEXT_FORMS.find(([other]) => other !== path);
    await page.goto(`${origin}${otherPath}`);
    assert.equal(await page.getByLabel(otherLabel).inputValue(), "", otherPath);
    await page.goBack();

    await card("Send it").click();
    await getSeenText(thanks).waitFor();
    await leaveAndComeBack();
    assert.equal(await field.inputValue(), "", `${path} after it was sent`);
    if (path === "/suggest") {
      await page.context().close();
    }
  }
});

test("a paste that is too long stays whole, and the form says how much too long it is", async () => {
  await openPage("/suggest");
  let suggestions = 0;
  page.on("request", (request) => {
    suggestions += request.url().endsWith("/api/suggestions") ? 1 : 0;
  });
  const field = page.getByLabel("Your idea");
  await field.focus();
  await page.keyboard.insertText("x".repeat(345));
  assert.equal((await field.inputValue()).length, 345);
  await getSeenText("Too long by 45 characters.").waitFor();
  assert.equal(await field.getAttribute("aria-invalid"), "true");
  await page
    .locator("#status-announcer")
    .getByText("Too long by 45 characters.")
    .waitFor({ state: "attached" });

  await card("Send it").click();
  assert.equal(await field.evaluate((box) => box === document.activeElement), true);
  assert.equal(suggestions, 0);

  for (let press = 0; press < 44; press += 1) {
    await page.keyboard.press("Backspace");
  }
  await getSeenText("Too long by 1 character.").waitFor();
  await page.keyboard.press("Backspace");
  await getSeenText("Too long").waitFor({ state: "detached" });
  assert.equal(await field.getAttribute("aria-invalid"), "false");
  await card("Send it").click();
  await getSeenText("Thanks! Your idea is on its way.").waitFor();
  assert.equal(suggestions, 1);
});

test("the button of a form keeps its place and its width while it sends, and at every message", async () => {
  for (const [path, label, api, thanks] of TEXT_FORMS) {
    for (const [viewport, fontSize] of [
      [LAPTOP, 16],
      [LAPTOP, 32],
      [PHONE, 16],
      [PHONE, 32],
      [SMALL_PHONE, 16],
      [SMALL_PHONE, 32],
    ]) {
      const name = `${path} at ${viewport.width}px, font ${fontSize}px`;
      await openPage(path, viewport);
      const devTools = await page.context().newCDPSession(page);
      await devTools.send("Page.setFontSizes", { fontSizes: { standard: fontSize } });
      const send = page.locator("button[type=submit]");
      // Its place in the form, because a click can scroll the page. The mouse goes away, because the
      // button lifts under it.
      const getPlace = async () => {
        await page.mouse.move(0, 0);
        await page.waitForTimeout(200);
        return send.evaluate((button) => {
          const { left, top, width } = button.getBoundingClientRect();
          const form = button.form.getBoundingClientRect();
          return { left, top: top - form.top, width, formHeight: form.height };
        });
      };
      const before = await getPlace();
      const letGo = await holdAnswers(api);
      await page.getByLabel(label).fill("My cat");
      await send.click();
      await card("Sending…").waitFor();
      // It is pressed down while it sends, so its top is lower.
      const { top, ...busy } = await getPlace();
      assert.ok(top - before.top <= 4, name);
      assert.deepEqual({ top: before.top, ...busy }, before, `${name}, while it sends`);
      letGo();
      await getSeenText(thanks).waitFor();
      assert.deepEqual(await getPlace(), before, `${name}, after the thanks`);

      await page.unroute(api);
      await page.route(api, (route) => route.abort());
      await page.getByLabel(label).fill("My cat");
      await send.click();
      await getSeenText("Could not reach the server.").waitFor();
      assert.deepEqual(await getPlace(), before, `${name}, after an error`);
      if (path !== "/report" || viewport !== SMALL_PHONE || fontSize !== 32) {
        await page.context().close();
      }
    }
  }
});

async function logIn() {
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await card("Log in").click();
  await page.getByRole("tab", { name: "Add a dilemma" }).waitFor();
}

test("the code of the admin page loads only there, and says so when it does not", async () => {
  await openPage("/");
  const urls = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto(`${origin}/play`);
  await page.getByText("First question?").waitFor();
  assert.deepEqual(
    urls.filter((url) => url.includes("AdminPage")),
    [],
  );

  await page.route("**/AdminPage-*.js", (route) => route.abort());
  await page.goto(`${origin}/admin`);
  await page.getByText("The trolley is off the rails.").waitFor();
  await page.unroute("**/AdminPage-*.js");
  await card("Load it again").click();
  await page.getByLabel("Password", { exact: true }).waitFor();
});

test("a message under a field does not move the button below it", async () => {
  for (const [path, button, message] of [
    ["/suggest", "Send it", "Write your idea first."],
    ["/report", "Send it", "Write what went wrong first."],
    ["/admin", "Log in", "Write the password first."],
  ]) {
    await openPage(path, PHONE);
    const before = await card(button).boundingBox();
    await card(button).click();
    await getSeenText(message).waitFor();
    // The mouse lies on the button, which lifts it.
    await page.mouse.move(0, 0);
    await page.waitForTimeout(200);
    assert.deepEqual(await card(button).boundingBox(), before, path);
    if (path !== "/admin") {
      await page.context().close();
    }
  }
});

test("what the admin writes is still there after the session ends", async () => {
  await openPage("/admin");
  await logIn();
  await page.getByRole("tab", { name: "Add a dilemma" }).click();
  await page.getByLabel("The dilemma").fill("A long text");
  await page.getByLabel("Who is on this track?").first().fill("1 cat");
  await page.getByLabel("Who is on this track?").last().fill("1 dog");
  await page.context().clearCookies();
  await card("Add to the game").click();
  await page.locator("main").getByText("Your session ended. Log in again.").waitFor();
  assert.equal(await page.getByLabel("The dilemma").isVisible(), false);

  await logIn();
  assert.equal(await page.getByLabel("The dilemma").inputValue(), "A long text");
  await card("Add to the game").click();
  await page.getByText("Added. It is dilemma 3").first().waitFor();

  await card("Log out").click();
  await page.getByLabel("Password", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("The dilemma").count(), 0);
});

test("after a failed delete, the admin sees the list as it is now", async () => {
  await openPage("/admin");
  await logIn();
  await card("Delete dilemma 1").click();
  // Another tab is faster.
  const [{ id }] = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  const deleted = await page.request.delete(`${origin}/api/admin/dilemmas/${id}`);
  assert.equal(deleted.status(), 204);
  await card(/^Delete dilemma$/).click();
  await page.locator("main").getByText("This dilemma does not exist.").waitFor();
  await page.getByText("First question?").waitFor({ state: "detached" });
  await page.getByRole("tab", { name: "Dilemmas (1)" }).waitFor();
});

test("the admin buttons say which dilemma, and why an edit has to wait", async () => {
  await openPage("/admin", PHONE);
  await logIn();
  await card("Edit dilemma 1").click();
  const otherEdit = card("Edit dilemma 2");
  assert.equal(await otherEdit.getAttribute("aria-disabled"), "true");
  assert.equal(await otherEdit.getAttribute("title"), "Close the open form first");
  await otherEdit.click({ force: true });
  assert.equal(await page.getByText("Edit dilemma 2.").count(), 0);

  const save = await card("Save changes").boundingBox();
  const cancel = await card("Cancel").boundingBox();
  assert.ok(save.y < cancel.y || (save.y === cancel.y && save.x < cancel.x));
});

test("the mode follows the system setting until the player picks one", async () => {
  await openPage("/");
  const getTheme = () => page.evaluate(() => document.documentElement.dataset.theme);
  assert.equal(await getTheme(), "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await card("Switch to light mode").waitFor();
  assert.equal(await getTheme(), "dark");

  await card("Switch to light mode").click();
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  assert.equal(await getTheme(), "light");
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

test("the admin form keeps a long paste whole, says how much too long it is, and does not send it", async () => {
  await openPage("/admin");
  await logIn();
  await page.getByRole("tab", { name: "Add a dilemma" }).click();
  let sent = 0;
  page.on("request", (request) => {
    sent += request.method() === "POST" ? 1 : 0;
  });
  const text = page.getByLabel("The dilemma");
  const [mainTrack, sideTrack] = await page.getByLabel("Who is on this track?").all();
  for (const [field, length, message] of [
    [text, 212, "Too long by 12 characters."],
    [mainTrack, 31, "Too long by 1 character."],
  ]) {
    await field.focus();
    await page.keyboard.insertText("x".repeat(length));
    assert.equal((await field.inputValue()).length, length);
    await getSeenText(message).waitFor();
    assert.equal(await field.getAttribute("aria-invalid"), "true");
  }
  await sideTrack.fill("1 dog");
  await card("Add to the game").click();
  assert.equal(await text.evaluate((box) => box === document.activeElement), true);
  await text.fill("Fine");
  await card("Add to the game").click();
  assert.equal(await mainTrack.evaluate((box) => box === document.activeElement), true);
  assert.equal(sent, 0);
  await mainTrack.fill("1 cat");
  await card("Add to the game").click();
  await page.getByText("Added. It is dilemma 3").first().waitFor();
  assert.equal(sent, 1);
});

test("an error of the server does not move the button of an admin form", async () => {
  const errorTexts = ["Could not reach the server.", "Wrong password."];
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    const name = `${viewport.width}px`;
    await openPage("/admin", viewport);
    const getPlace = async (button) => {
      await page.mouse.move(0, 0);
      await page.waitForTimeout(200);
      return card(button).evaluate((element) => {
        const { left, top } = element.getBoundingClientRect();
        const form = element.form.getBoundingClientRect();
        return { left, top: top - form.top, formHeight: form.height };
      });
    };
    const logInPlace = await getPlace("Log in");
    await page.getByLabel("Password", { exact: true }).fill("not the password");
    await card("Log in").click();
    await getSeenText(errorTexts[1]).waitFor();
    assert.deepEqual(
      await getPlace("Log in"),
      logInPlace,
      `the login with a wrong password, ${name}`,
    );
    await page.locator("#alert-announcer").getByText(errorTexts[1]).waitFor({ state: "attached" });
    await page.route("**/api/admin/login", (route) => route.abort());
    await card("Log in").click();
    await getSeenText(errorTexts[0]).waitFor();
    assert.deepEqual(await getPlace("Log in"), logInPlace, `the login without a server, ${name}`);
    await page.unroute("**/api/admin/login");

    await logIn();
    await page.getByRole("tab", { name: "Add a dilemma" }).click();
    await page.getByLabel("The dilemma").fill("A text");
    await page.getByLabel("Who is on this track?").first().fill("1 cat");
    await page.getByLabel("Who is on this track?").last().fill("1 dog");
    const addPlace = await getPlace("Add to the game");
    await page.route("**/api/admin/dilemmas", (route) => route.abort());
    await card("Add to the game").click();
    await getSeenText(errorTexts[0]).waitFor();
    assert.deepEqual(await getPlace("Add to the game"), addPlace, `the dilemma form, ${name}`);
    if (viewport !== SMALL_PHONE) {
      await page.context().close();
    }
  }
});
