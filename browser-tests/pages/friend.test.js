// "Play against a friend": a player shares a link at the end, the friend plays blind, both see where they differ, and the
// friend sends a link back.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createDilemma,
  resetVoteLimit,
  sequelize,
  updateDilemma,
} from "../../scripts/start-game.js";
import starterDilemmas from "../../server/src/db/dilemmas.json" with { type: "json" };
import { LAPTOP, PHONE, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "../helpers/screens.js";
import { card, getFocusedText, openEmptyPage, origin, page, waitForFocus } from "./player.js";

const main = () => page.locator("main");

// A new game with these starter dilemmas, by their number from 0, and no player yet.
async function fillGame(numbers) {
  await sequelize.sync({ force: true });
  await resetVoteLimit();
  for (const { text, doNothing, pullTheLever, key } of numbers.map((n) => starterDilemmas[n])) {
    await createDilemma(text, doNothing, pullTheLever, { key });
  }
}

const THREE = [0, 1, 2];
const ALL = [...starterDilemmas.keys()];
// The pictures of the scene, by the setting of the device.
const LIGHTS = { light: "day", dark: "night" };

async function openNewPlayer(viewport = LAPTOP, options = {}) {
  await openEmptyPage({ viewport, colorScheme: "light", ...options });
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (text) => {
      window.copied = text;
    };
  });
}

// Votes without the page. answers: 1 for "Pull it" and 0 for "Leave it", for each dilemma from the first one on.
async function answer(answers, { request } = page) {
  const dilemmas = await (await request.get(`${origin}/api/dilemmas`)).json();
  for (const [index, position] of answers.entries()) {
    const { id, options } = dilemmas[index];
    const data = { optionId: options[position].id };
    const vote = await request.post(`${origin}/api/dilemmas/${id}/votes`, { data });
    assert.equal(vote.status(), 200);
  }
}

// The link that the button copies.
async function copyLink(button) {
  await card(button).click();
  await main().getByText("Link copied. Paste it in a chat.").waitFor();
  const lines = (await page.evaluate(() => window.copied)).split("\n");
  return lines.at(-1);
}

// The link of a player who gave these answers. The page of that player stays open.
async function getLinkOfFriend(answers) {
  await openNewPlayer();
  await answer(answers);
  await page.goto(`${origin}/play`);
  return copyLink("Play against a friend");
}

test("a friend plays blind, both see where they differ, and the friend sends the answers back", async () => {
  await fillGame(THREE);
  const link = await getLinkOfFriend([1, 0, 1]);
  const firstPlayer = page;
  assert.match(link, /\/friend#ask=[0-9a-q]+$/);

  await openNewPlayer();
  const requests = [];
  page.on("request", (request) => requests.push(request.url() + (request.postData() ?? "")));
  await page.goto(link);
  await main().getByText("A friend wants to know").waitFor();
  await page.getByRole("heading", { name: "Would you do the same?" }).waitFor();
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await waitForFocus(starterDilemmas[0].text);
  const seen = [];
  for (const choice of [/Pull it/, /Pull it/, /Leave it/]) {
    seen.push(await main().innerText());
    await card(choice).click();
    await card(/Next dilemma|See your verdict/).waitFor();
    seen.push(await main().innerText());
    await card(/Next dilemma|See your verdict/).click();
  }
  const withoutLine = seen.join("\n").replaceAll("Against your friend", "");
  assert.doesNotMatch(withoutLine, /friend/i, "nothing about the friend's answers before the end");
  assert.doesNotMatch(
    withoutLine,
    /%|\d votes/,
    "a split of two votes tells what the friend picked",
  );

  await main().getByText("You agree on 1 of 3.").waitFor();
  await page.getByRole("link", { name: "See where you differ" }).click();
  await waitForFocus("You agree on 1 of 3.");
  assert.equal(await page.getByRole("listitem").count(), 2);
  await main().getByText("You hit your grandma to save the baby.").waitFor();
  await main().getByText("Your friend hit the baby to save their grandma.").waitFor();
  const letters = link.split("=")[1];
  assert.deepEqual(
    requests.filter((text) => text.includes(letters)),
    [],
    "the server never gets the answers of the link",
  );

  const backLink = await copyLink("Send your answers");
  assert.match(backLink, /\/friend#back=/);
  await firstPlayer.goto(backLink);
  const firstMain = firstPlayer.locator("main");
  await firstPlayer.getByRole("heading", { name: "You agree on 1 of 3." }).waitFor();
  await firstMain.getByText("You hit the baby to save your grandma.").waitFor();
  await firstMain.getByText("Your friend hit their grandma to save the baby.").waitFor();
  assert.equal(await firstPlayer.getByRole("button", { name: "Send your answers" }).count(), 0);
  await firstPlayer.context().close();
});

test("the player sees that the game is against a friend and which dilemma it is, and nothing gets smaller for it", async () => {
  await fillGame(THREE);
  const link = await getLinkOfFriend([1, 0, 1]);
  await page.context().close();
  const getPlaces = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("main .scene-box, main h1, main a, main button")].map(
        (part) => {
          const { x, y, width, height } = part.getBoundingClientRect();
          return [x, y, width, height];
        },
      ),
    );
  const getLine = () => main().getByText("Against your friend").filter({ visible: true });
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE, PHONE_ON_ITS_SIDE]) {
    const size = `${viewport.width}px`;
    // Without a friend.
    await openNewPlayer(viewport);
    const places = {};
    for (const path of ["/", "/play"]) {
      await page.goto(`${origin}${path}`);
      await page.waitForLoadState("networkidle");
      assert.equal(await getLine().count(), 0);
      places[path] = await getPlaces();
    }
    await page.context().close();

    await openNewPlayer(viewport);
    await page.goto(link);
    await page.getByRole("link", { name: "Play", exact: true }).waitFor();
    for (const path of ["/", "/play"]) {
      await page.goto(`${origin}${path}`);
      await getLine().waitFor();
      await page.waitForLoadState("networkidle");
      // A phone shows a shorter line. A screen reader gets all of it. The game says the number once.
      const line =
        path === "/" ? /^Against your friend: 3 to go$/i : /Dilemma 1 of 3 · Against your friend$/;
      assert.match(await getLine().textContent(), line);
      assert.deepEqual(await getPlaces(), places[path], `${path} at ${size}`);
      const { x, width } = await getLine().boundingBox();
      assert.ok(x >= 0 && x + width <= viewport.width, size);
    }
    // The next dilemma has the next number.
    await card(/Pull it/).click();
    await card(/Next dilemma/).click();
    await getLine().filter({ hasText: "Dilemma 2 of 3" }).waitFor();
    await page.goto("about:blank");
    await answer([1, 1, 1]);
    await page.goto(origin);
    await main().getByText("Against your friend: all done").waitFor();
    await page.context().close();
    await resetVoteLimit();
  }
});

test("on a phone on its side the line about the friend stays in one row and off the sun and the moon", async () => {
  await fillGame(ALL);
  const link = await getLinkOfFriend(ALL.map(() => 1));
  await page.context().close();
  // How high the scene is, and which parts of the line that a player sees lie on the sun or the moon.
  const measure = () =>
    page.evaluate(() => {
      const isShown = (part) => getComputedStyle(part).visibility === "visible";
      const lights = [...document.querySelectorAll(".scene-sun, .scene-moon")].filter(isShown);
      const light = lights[0].getBoundingClientRect();
      const line = [...document.querySelectorAll("main p")].find((part) =>
        part.textContent.includes("Dilemma 1 of 20"),
      );
      const words = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      const onLight = [];
      while (words.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(words.currentNode);
        // The part that only screen readers get is 1 px wide.
        const isSeen = words.currentNode.parentElement.getBoundingClientRect().width > 1;
        const { left, right, top, bottom } = range.getBoundingClientRect();
        const isAside = right < light.left || left > light.right;
        if (isSeen && !isAside && bottom > light.top && top < light.bottom) {
          onLight.push(words.currentNode.textContent);
        }
      }
      const { top, height } = document.querySelector(".scene-box").getBoundingClientRect();
      return { onLight, scene: { top, height } };
    });
  const measureAll = async () => {
    const all = {};
    for (const [width, height] of [
      [667, 375],
      [812, 375],
      [844, 390],
      [932, 430],
    ]) {
      await page.setViewportSize({ width, height });
      // The page has its new size.
      await page.waitForFunction((size) => window.innerWidth === size, width);
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => setTimeout(done))),
      );
      for (const colorScheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme });
        await page.locator(`html[data-pictures="${LIGHTS[colorScheme]}"]`).waitFor();
        all[`${width}x${height}, ${colorScheme}`] = await measure();
      }
    }
    return all;
  };

  await openNewPlayer(PHONE_ON_ITS_SIDE);
  await page.goto(`${origin}/play`);
  await page.locator(".scene-stage").waitFor();
  const alone = await measureAll();
  for (const [size, { onLight }] of Object.entries(alone)) {
    assert.deepEqual(onLight, [], `alone, ${size}`);
  }
  await page.goto(link);
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await main().getByText("Against your friend").waitFor();
  assert.deepEqual(await measureAll(), alone);
});

test("the photo goes out with a link too, so who sees it can play against the player", async () => {
  await fillGame(THREE);
  await openNewPlayer();
  await page.addInitScript(() => delete Navigator.prototype.canShare);
  await answer([1, 0, 1]);
  await page.goto(`${origin}/play`);
  await main().getByText("You get the photo, and a link for friends.").waitFor();
  await Promise.all([page.waitForEvent("download"), card("Save the photo").click()]);
  await main().getByText("Photo saved, text copied.").waitFor();
  const lines = (await page.evaluate(() => window.copied)).split("\n");
  assert.equal(lines.at(-2), "Play against me: would you do the same?");
  const link = lines.at(-1);
  assert.equal(link, await copyLink("Play against a friend"));
  await page.context().close();

  await openNewPlayer();
  await answer([1, 1, 1]);
  await page.goto(link);
  await page.getByRole("heading", { name: "You agree on 2 of 3." }).waitFor();
});

test("the photo and the game against a friend have their own icon, and say what the friend gets", async () => {
  await fillGame(THREE);
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    await openNewPlayer(viewport);
    await answer([1, 0, 1]);
    await page.goto(`${origin}/play`);
    const icons = [];
    for (const [name, hint] of [
      [
        /(Save|Share) the photo/,
        /They get this picture, and a link to play\.|You get the photo, and a link for friends\./,
      ],
      ["Play against a friend", "They play blind, then see where you differ."],
    ]) {
      icons.push(await card(name).locator("svg").innerHTML());
      const { height } = await main().getByText(hint).boundingBox();
      assert.ok(height < 24, `“${hint}” takes ${height}px at ${viewport.width}px`);
    }
    assert.notEqual(icons[0], icons[1]);
    await page.context().close();
  }
});

test("the page before the game tells a half-played game, and it waits for the last answer", async () => {
  await fillGame(THREE);
  const link = await getLinkOfFriend([0, 0, 0]);
  await page.context().close();
  await openNewPlayer();
  await answer([1, 0]);
  await page.goto(link);
  await page.getByRole("link", { name: "Continue at 3 of 3" }).waitFor();
  assert.doesNotMatch(await main().innerText(), /agree on|Your friend hit/);
  await answer([1, 0, 0]);
  await page.reload();
  await page.getByRole("heading", { name: "You agree on 2 of 3." }).waitFor();
});

test("the player's own link says so", async () => {
  await fillGame(ALL);
  const link = await getLinkOfFriend(ALL.map((number) => number % 2));
  await page.goto(link);
  await page
    .getByRole("heading", { name: `You agree on ${ALL.length} of ${ALL.length}.` })
    .waitFor();
  await main().getByText("Is this your own link?").waitFor();
  assert.equal(await page.getByRole("heading", { level: 2 }).count(), 0);
});

test("all differences are in a closed list, also by keyboard, when there are more than 3", async () => {
  await fillGame([0, 1, 2, 3, 4]);
  const link = await getLinkOfFriend([1, 1, 1, 1, 1]);
  await page.context().close();
  const lists = [
    [[1, 1, 0, 0, 0], null],
    [[1, 0, 0, 0, 0], "All 4 differences"],
  ];
  for (const [answers, title] of lists) {
    await openNewPlayer();
    await answer(answers);
    await page.goto(link);
    await page.getByRole("heading", { level: 2 }).waitFor();
    if (title === null) {
      assert.equal(
        await main()
          .getByText(/^All \d/)
          .count(),
        0,
      );
      await page.context().close();
      continue;
    }
    const lines = main().locator("details li");
    assert.equal(await lines.first().isVisible(), false);
    await main().getByText(title).focus();
    await page.keyboard.press("Enter");
    await lines.first().waitFor();
    assert.equal(await lines.count(), 4);
    assert.match(
      await lines.nth(0).innerText(),
      /You hit the robber\. Your friend hit their boss\./,
    );
  }
});

test("questions that left the game do not count, and a link with none left says it is old", async () => {
  await fillGame([0, 1, 2, 3]);
  const link = await getLinkOfFriend([1, 1, 1, 1]);
  const oldLink = link;
  await page.context().close();

  // One dilemma is gone, and one is new.
  await fillGame([0, 2, 3, 5]);
  await openNewPlayer();
  await answer([1, 0, 1, 1]);
  await page.goto(link);
  await page.getByRole("heading", { name: "You agree on 2 of 3." }).waitFor();
  await main().getByText("Some dilemmas changed between your two games.").waitFor();
  await main().getByText("You hit your grandma to save the baby.").waitFor();
  await page.context().close();

  await fillGame([7, 8]);
  await openNewPlayer();
  await page.goto(oldLink);
  await page.getByRole("heading", { name: "This link is from an older game." }).waitFor();
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await waitForFocus(starterDilemmas[7].text);
});

test("a dilemma whose tracks changed is another question", async () => {
  await fillGame(THREE);
  const link = await getLinkOfFriend([1, 1, 1]);
  const [{ id, text }] = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  await updateDilemma(
    id,
    text,
    ...[2, 3].map((n) => ({ trackLabel: `${n} cats`, peopleOnTrack: n })),
  );
  await page.goto(link);
  await page.getByRole("heading", { name: "You agree on 2 of 2." }).waitFor();
});

test("a broken link says so, and the player can still play", async () => {
  await fillGame(THREE);
  const link = await getLinkOfFriend([0, 1, 0]);
  await page.context().close();
  await openNewPlayer();
  for (const broken of [link.slice(0, -1), `${origin}/friend`, `${origin}/friend#ask=hello`]) {
    await page.goto("about:blank");
    await page.goto(broken);
    await page.getByRole("heading", { name: "This link took the wrong track." }).waitFor();
  }
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await waitForFocus(starterDilemmas[0].text);
});

test("a broken link looks like an address without a page: the same title and the same button", async () => {
  await fillGame(THREE);
  await openNewPlayer(PHONE);
  const looks = [];
  for (const path of ["/nowhere", "/friend#ask=hello"]) {
    await page.goto(`${origin}${path}`);
    const button = page.getByRole("link", { name: "Back to the start" });
    const { height } = await button.boundingBox();
    const fontSize = await button.evaluate((link) => getComputedStyle(link).fontSize);
    const titleTop = (await page.getByRole("heading", { level: 1 }).boundingBox()).y;
    looks.push({ height, fontSize, titleTop });
  }
  assert.deepEqual(looks[0], looks[1]);
});

test("the last of two links counts, also in the same tab, and the back button goes to the one before", async () => {
  await fillGame(THREE);
  const first = await getLinkOfFriend([0, 0, 0]);
  await page.context().close();
  const second = await getLinkOfFriend([1, 1, 1]);
  await page.context().close();
  await openNewPlayer();
  await answer([1, 1, 0]);
  await page.goto(first);
  await page.getByRole("heading", { name: "You agree on 1 of 3." }).waitFor();
  await page.goto(second);
  await page.getByRole("heading", { name: "You agree on 2 of 3." }).waitFor();

  await page.getByRole("link", { name: "See your own verdict" }).click();
  await page.getByText("End of the line").waitFor();
  await main().getByText("You agree on 2 of 3.").waitFor();
  await page.goBack();
  await page.getByRole("heading", { name: "You agree on 2 of 3." }).waitFor();
  await page.goBack();
  await page.getByRole("heading", { name: "You agree on 1 of 3." }).waitFor();
});

test("Play again forgets the friend", async () => {
  await fillGame(THREE);
  const link = await getLinkOfFriend([0, 0, 0]);
  await page.goto(link);
  await page.getByRole("link", { name: "See your own verdict" }).click();
  await page.getByRole("link", { name: "See where you differ" }).waitFor();
  await page.getByRole("button", { name: "Play again", exact: true }).click();
  await card("Delete and play again").click();
  await waitForFocus(starterDilemmas[0].text);
  await answer([1, 1, 1]);
  await page.reload();
  await card("Play against a friend").waitFor();
  assert.equal(await page.getByRole("link", { name: "See where you differ" }).count(), 0);
});

const playAgain = () => page.getByRole("button", { name: "Play again", exact: true });

// What the question before a new game says. It closes the question again.
async function readQuestion() {
  // The test scrolls here in no time, which brings this button under the last tap: that is a double tap for the page
  // (secondTap.js). A person needs longer than this to scroll.
  await page.waitForTimeout(500);
  await playAgain().click();
  const question = await main()
    .getByText(/^A new game deletes/)
    .innerText();
  await card("Cancel").click();
  return question;
}

test("the question before a new game says when a comparison goes, and only then", async () => {
  await fillGame(THREE);
  await openNewPlayer();
  await answer([1, 0, 1]);
  await page.goto(`${origin}/play`);
  const plain = "A new game deletes your answers from this one. You can't get them back.";
  assert.equal(await readQuestion(), plain);

  // The player asked a friend, who can still answer.
  const link = await copyLink("Play against a friend");
  assert.match(
    await readQuestion(),
    /If a friend answers your link later, there's nothing to compare/,
  );
  await page.reload();
  assert.match(await readQuestion(), /If a friend answers your link later/);
  await playAgain().click();
  await card("Delete and play again").click();
  await waitForFocus(starterDilemmas[0].text);
  await answer([1, 1, 1]);
  await page.reload();
  assert.equal(await readQuestion(), plain, "in the game after it");

  // The answers of a friend are there.
  await page.goto(link);
  await page.getByRole("link", { name: "See your own verdict" }).click();
  assert.match(await readQuestion(), /your answers and your friend's, so you can't compare/);
});

test("a text that the player must copy by hand counts as sent", async () => {
  await fillGame(THREE);
  for (const button of ["Play against a friend", "Save the photo"]) {
    await openNewPlayer();
    await page.addInitScript(() => {
      delete Navigator.prototype.canShare;
      navigator.clipboard.writeText = async () => {
        throw new DOMException("", "NotAllowedError");
      };
    });
    await answer([1, 0, 1]);
    await page.goto(`${origin}/play`);
    await card(button).click();
    await page.getByLabel(/Couldn't copy/).waitFor();
    assert.match(await readQuestion(), /If a friend answers your link later/, button);
  }
});

test("a share menu that the player closed sent no link", async () => {
  await fillGame(THREE);
  await openNewPlayer(PHONE, { hasTouch: true, isMobile: true });
  await page.addInitScript(() => {
    window.shares = 0;
    navigator.canShare = () => true;
    navigator.share = async () => {
      window.shares += 1;
      if (!window.isSent) {
        throw new DOMException("", "AbortError");
      }
    };
  });
  await answer([1, 1, 1]);
  await page.goto(`${origin}/play`);
  for (const [index, button] of ["Play against a friend", "Share the photo"].entries()) {
    await card(button).tap();
    await page.waitForFunction((count) => window.shares === count, index + 1);
  }
  await card("Share the photo").waitFor();
  assert.match(await readQuestion(), /You can't get them back/);
  await page.evaluate(() => (window.isSent = true));
  await card("Share the photo").tap();
  await page.waitForFunction(() => window.shares === 3);
  await card("Share the photo").waitFor();
  assert.match(await readQuestion(), /If a friend answers your link later/);
});

test("the longest question before a new game moves nothing", async () => {
  await fillGame(THREE);
  const link = await getLinkOfFriend([0, 0, 0]);
  await page.context().close();
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE]) {
    for (const isAsked of [true, false]) {
      await openNewPlayer(viewport);
      await answer([1, 1, 1]);
      await page.goto(isAsked ? link : `${origin}/play`);
      if (isAsked) {
        await page.getByRole("link", { name: "See your own verdict" }).click();
      } else {
        await copyLink("Play against a friend");
      }
      const report = page.getByRole("link", { name: "Report a problem" });
      // Later than a double tap: see readQuestion.
      await page.waitForTimeout(500);
      await playAgain().scrollIntoViewIfNeeded();
      const before = await report.boundingBox();
      await playAgain().click();
      await card("Delete and play again").waitFor();
      assert.deepEqual(await report.boundingBox(), before, `${viewport.width}px`);
      await page.context().close();
    }
  }
});

test("without cookies there is nothing to compare, and the end screen says why", async () => {
  await fillGame([0]);
  const link = await getLinkOfFriend([0]);
  await page.context().close();
  await openNewPlayer();
  await page.goto(link);
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await card(/Pull it/).click();
  await card(/See your verdict/).waitFor();
  await page.context().clearCookies();
  await card(/See your verdict/).click();
  await waitForFocus("No verdict this time.");
  assert.match(await main().innerText(), /see where you and your friend differ/);
});

test("a browser that saves nothing still compares at the end", async () => {
  await fillGame([0]);
  const link = await getLinkOfFriend([0]);
  await page.context().close();
  await openNewPlayer();
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("", "SecurityError");
      },
    });
  });
  await page.goto(link);
  await page.getByRole("link", { name: "Play", exact: true }).click();
  await card(/Pull it/).click();
  await card(/See your verdict/).click();
  await main().getByText("You agree on 0 of 1.").waitFor();
});

test("a phone opens its share menu, and a menu that the player closes says nothing", async () => {
  await fillGame(THREE);
  await openNewPlayer(PHONE, { hasTouch: true, isMobile: true });
  await page.addInitScript(() => {
    window.shared = [];
    navigator.share = async (data) => {
      window.shared.push(data);
      if (window.shareError) {
        throw new DOMException("", window.shareError);
      }
    };
  });
  await answer([1, 1, 1]);
  await page.goto(`${origin}/play`);
  const button = card("Play against a friend");
  await button.tap();
  await page.waitForFunction(() => window.shared.length === 1);
  const [{ text, url }] = await page.evaluate(() => window.shared);
  assert.match(text, /Play blind, then see where we differ\.$/);
  assert.match(url, /^http.+\/friend#ask=/);

  await page.evaluate(() => (window.shareError = "AbortError"));
  await button.tap();
  await page.waitForFunction(() => window.shared.length === 2);
  assert.equal(await page.evaluate(() => window.copied), undefined);

  await page.evaluate(() => (window.shareError = "NotAllowedError"));
  await button.tap();
  await main().getByText("Link copied. Paste it in a chat.").waitFor();
});

test("a link that can not be copied is there to select", async () => {
  await fillGame(THREE);
  await openNewPlayer();
  await answer([1, 1, 1]);
  await page.goto(`${origin}/play`);
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new DOMException("", "NotAllowedError");
    };
  });
  await card("Play against a friend").press("Enter");
  assert.match(await page.getByLabel("Couldn't copy it.").inputValue(), /\/friend#ask=/);
  assert.equal(await getFocusedText(), "Play against a friend");
});

test("a server that is down can be asked again", async () => {
  await fillGame(THREE);
  const link = await getLinkOfFriend([0, 0, 0]);
  await page.context().close();
  await openNewPlayer();
  await page.route("**/api/dilemmas", (route) => route.abort());
  await page.goto(link);
  await main().getByText("Couldn't reach the server.").waitFor();
  await page.unroute("**/api/dilemmas");
  await card("Try again").click();
  await waitForFocus("Would you do the same?");
});

test("the page of two friends fits every screen, with every fight and a big font", async () => {
  await fillGame(ALL);
  const link = await getLinkOfFriend(ALL.map(() => 0));
  await page.context().close();
  for (const viewport of [LAPTOP, PHONE, SMALL_PHONE, PHONE_ON_ITS_SIDE]) {
    await openNewPlayer(viewport);
    await resetVoteLimit();
    await answer(ALL.map(() => 1));
    // The font size of the browser, as in its settings. Also the rem of the media queries follow it.
    const devTools = await page.context().newCDPSession(page);
    for (const standard of [16, 32]) {
      await devTools.send("Page.setFontSizes", { fontSizes: { standard } });
      for (const [address, heading] of [
        [link, `You agree on 0 of ${ALL.length}.`],
        [`${origin}/play`, "Full-time lever puller."],
      ]) {
        await page.goto("about:blank");
        await page.goto(address);
        await page.getByRole("heading", { name: heading }).waitFor();
        await page.locator("details summary").click();
        const tooWide = await page.evaluate(() => {
          const { right: edge } = document.querySelector("main").getBoundingClientRect();
          return [...document.querySelectorAll("main :not(.photo, .photo *)")]
            .filter((part) => part.getBoundingClientRect().right > edge + 1)
            .map(({ tagName, textContent }) => `${tagName} ${textContent.slice(0, 40)}`);
        });
        assert.deepEqual(tooWide, [], `${heading} at ${viewport.width}px, font ${standard}px`);
      }
    }
    await page.context().close();
  }
});
