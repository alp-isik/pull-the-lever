// The end screen: playing again, the three numbers, sharing the photo, and the page “What the game saves”.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vote } from "../../scripts/start-game.js";
import { LAPTOP, PHONE, SMALL_PHONE } from "../helpers/screens.js";
import { holdRequests } from "../helpers/steps.js";
import { card, getFocusedText, openPage, origin, page, waitForFocus } from "./player.js";

// Plays both dilemmas, and loses the cookie of the player before the end screen opens.
async function playWithoutCookies() {
  await card(/Pull it/).click();
  await card(/Next dilemma/).click();
  await card(/Pull it/).click();
  await card(/See your verdict/).waitFor();
  await page.context().clearCookies();
  await card(/See your verdict/).press("Enter");
  await waitForFocus("No verdict this time.");
}

test("without cookies, the end screen says why there is no verdict", async () => {
  await openPage("/play");
  await playWithoutCookies();
  assert.match(await page.locator("main").innerText(), /Allow cookies for this site/);
  // Nothing of this player is on the server, so there is nothing to ask.
  await playAgain().click();
  await waitForFocus("First question?");
});

test("without cookies, a double click on Play again starts only one game", async () => {
  await openPage("/play");
  await page.evaluate(() => localStorage.setItem("tram", "melbourne"));
  await page.reload();
  await playWithoutCookies();
  // The first click brings the trolley of Istanbul. A second one would bring that of Oslo, whose pictures come
  // in the middle of the new game.
  await page.evaluate(() => (Math.random = () => 0));
  const letGo = await holdRequests(page, /\/backdrops\/oslo\//);
  await playAgain().dblclick();
  await waitForFocus("First question?");
  await card(/Pull it/).click();
  await card(/Next dilemma/).waitFor();
  letGo();
  await page.waitForTimeout(500);
  assert.ok(await card(/Next dilemma/).isVisible());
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

test("on a phone the big buttons are as wide as each other, here and on the front page", async () => {
  await openEndScreen(PHONE);
  const getWidths = (names) =>
    Promise.all(
      names.map(async (name) => {
        const button = page.locator("main a, main button").getByText(name, { exact: true });
        return (await button.boundingBox()).width;
      }),
    );
  const endWidths = await getWidths(["Play again", "Back to the start", "Suggest a dilemma"]);
  assert.equal(new Set(endWidths).size, 1, `${endWidths}`);
  await page.goto(origin);
  const frontWidths = await getWidths(["See your verdict", "Suggest a dilemma"]);
  assert.equal(new Set(frontWidths).size, 1, `${frontWidths}`);
});

// Exact, or it also finds "Delete and play again".
const playAgain = () => page.getByRole("button", { name: "Play again", exact: true });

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
  const letGo = await holdRequests(page, "**/api/players/me");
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
  assert.match(await page.locator("main").innerText(), /You're the first to answer this one/);
  assert.equal(await Vote.count(), 1);
});

test("the three numbers show only when a dilemma has 5 votes", async () => {
  await openEndScreen();
  const main = page.locator("main");
  assert.match(await main.innerText(), /You're one of the first players/);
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
  await page.getByRole("link", { name: "What the game saves" }).click();
  await waitForFocus("What the game saves");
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
  assert.equal(await page.getByLabel("Couldn't copy the text.").inputValue(), text);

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

test("What the game saves opens from the front page and from the end screen", async () => {
  await openEndScreen();
  await page.getByRole("link", { name: "What the game saves" }).click();
  await waitForFocus("What the game saves");
  await page.goBack();
  await playAgain().waitFor();

  await page.getByRole("link", { name: "Pull the Lever" }).click();
  await page.getByRole("link", { name: "What the game saves" }).click();
  await waitForFocus("What the game saves");
});

const deleteMyAnswers = () => page.getByRole("button", { name: "Delete my answers" });

test("What the game saves deletes the answers of a player in the middle of a game", async () => {
  await openPage("/");
  const [{ id, options }] = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  const data = { optionId: options[0].id };
  await page.request.post(`${origin}/api/dilemmas/${id}/votes`, { data });
  await page.reload();
  await page.getByRole("link", { name: "Continue at 2 of 2" }).waitFor();
  await page.getByRole("link", { name: "What the game saves" }).click();

  await deleteMyAnswers().press("Enter");
  assert.equal(await getFocusedText(), "Cancel");
  await page.keyboard.press("Escape");
  assert.equal(await getFocusedText(), "Delete my answers");
  assert.equal(await Vote.count(), 1);

  await page.route("**/api/players/me", (route) => route.abort());
  await page.keyboard.press("Enter");
  await card("Delete them").click();
  await page.locator("main").getByText("Couldn't reach the server.").waitFor();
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

test("What the game saves: a player without answers can press the button too", async () => {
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
  await page.locator("main").getByText("Couldn't reach the server.").waitFor();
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
    const report = page.getByRole("link", { name: "Report a problem" });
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
    await page.context().close();
  }
});

test("a player who leaves while Play again deletes stays on the other page", async () => {
  await openEndScreen();
  const letGo = await holdRequests(page, "**/api/players/me");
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

test("the mouse wheel over the top bar scrolls the page", async () => {
  await openEndScreen();
  const getScroll = () => page.evaluate(() => document.querySelector("main").scrollTop);
  // In the middle of it, and at the edge of the window.
  for (const x of [LAPTOP.width / 2, 5]) {
    const before = await getScroll();
    await page.mouse.move(x, 20);
    await page.mouse.wheel(0, 50);
    await page.waitForTimeout(300);
    assert.equal(await getScroll(), before + 50);
  }
});

test("the message that the answers are deleted is in view", async () => {
  await openPage("/privacy", PHONE);
  await deleteMyAnswers().evaluate((button) => button.scrollIntoView({ block: "end" }));
  await deleteMyAnswers().click();
  await card("Delete them").click();
  const message = page.locator("main").getByText("Your answers are deleted.");
  await message.waitFor();
  const { y, height } = await message.boundingBox();
  assert.ok(y + height <= PHONE.height, `it ends at ${y + height}px`);
});
