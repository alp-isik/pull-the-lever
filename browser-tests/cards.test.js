// Check the Play page of the built game in Chrome: on phones, a vote never changes the size of the answer
// cards. On every screen, the scene keeps its size at a vote, with and without a credit, and the line about
// each answer fits in its room. On every window, also a small one or with a big browser font, every word of the
// answers fits. Here and on the front page there is no hole under the scene. It uses a fresh database in
// memory.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { describeTrack } from "../client/src/components/play/trackWords.js";
import {
  addStarterDilemmas,
  resetVoteLimit,
  startGame,
  stopGame,
  Vote,
} from "../scripts/start-game.js";
import starterDilemmas from "../server/src/db/dilemmas.json" with { type: "json" };

const PHONES = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 383, height: 830 },
  { width: 384, height: 832 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];

// The lowest ones have the bars of the browser.
const PHONES_ON_THEIR_SIDE = [
  { width: 667, height: 331 },
  { width: 667, height: 375 },
  { width: 734, height: 340 },
  { width: 844, height: 390 },
];

// The phones and two laptops.
const SCREENS = [
  ...PHONES,
  ...PHONES_ON_THEIR_SIDE,
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];
// Small windows, some of them as wide as a laptop at a zoom of 200%, and the big font that a person
// can set in the browser, in pixels (16 is the usual one).
const SMALL_WINDOWS = [
  { width: 320, height: 256 },
  { width: 480, height: 360 },
  { width: 640, height: 400 },
  { width: 667, height: 375 },
  { width: 720, height: 450 },
  { width: 844, height: 390 },
  { width: 390, height: 844, font: 32 },
  { width: 320, height: 568, font: 32 },
];
// Phones where only the text is bigger, in percent: the width of the screen in letters does not tell it.
const BIG_TEXTS = [
  { width: 320, height: 568, text: 130 },
  { width: 360, height: 640, text: 130 },
  { width: 393, height: 852, text: 130 },
  { width: 430, height: 932, text: 130 },
];
const BIG_SCREENS = [
  { width: 2133, height: 1200 },
  { width: 1440, height: 900 },
];
const BIGGEST_GAP = 60;

// The first starter dilemma has the longest credit, the third one has none.
const CREDIT_DILEMMAS = [0, 2];

// The two answers. The header has a button of this kind too: the one of the trolley.
const CARDS = "main button[aria-disabled]";

let browser;
let origin;

before(async () => {
  ({ browser, origin } = await startGame());
  await addStarterDilemmas();
});

after(stopGame);

// skippedCount: how many dilemmas from the start the player has answered already.
async function openPlayPage({ width, height, font, text }, skippedCount = 0) {
  const viewport = { width, height };
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  if (font) {
    const devTools = await context.newCDPSession(page);
    await devTools.send("Page.setFontSizes", { fontSizes: { standard: font } });
  }
  page.setDefaultTimeout(5000);
  // All votes of this script come from one address, so they would reach the limit.
  await resetVoteLimit();
  const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  for (const dilemma of dilemmas.slice(0, skippedCount)) {
    await page.request.post(`${origin}/api/dilemmas/${dilemma.id}/votes`, {
      data: { optionId: dilemma.options[0].id },
    });
  }
  await page.goto(`${origin}/play`);
  await page.getByRole("button", { name: /Pull it/ }).waitFor();
  if (text) {
    await page.addStyleTag({ content: `html { font-size: ${text}% }` });
  }
  await page.evaluate(() => document.fonts.ready);
  return page;
}

// The top and the height of both cards, in pixels.
async function getCardBoxes(page) {
  const boxes = await page.locator(CARDS).evaluateAll((cards) =>
    cards.map((card) => {
      const box = card.getBoundingClientRect();
      return { top: box.top, height: box.height };
    }),
  );
  assert.equal(boxes.length, 2, "the two answers, and no other button");
  return boxes;
}

// The scene's size and place, and how far the page scrolls, in pixels.
function getSceneBox(page) {
  return page.evaluate(() => {
    const { x, y, width, height } = document.querySelector(".scene-window").getBoundingClientRect();
    const main = document.querySelector("main");
    return { x, y, width, height, scroll: main.scrollHeight - main.clientHeight };
  });
}

// 1 of 5 votes: "Only 20% would do the same. 5 votes."
async function addOtherVotes(dilemma) {
  await Vote.destroy({ where: {} });
  await Vote.bulkCreate(
    Array.from({ length: 4 }, (unused, index) => ({
      playerId: `other-player-${index}`,
      dilemmaId: dilemma.id,
      optionId: dilemma.options[1].id,
    })),
  );
}

test("the scene keeps its size at a vote, with and without a credit, and nothing scrolls", async () => {
  for (const screen of SCREENS) {
    const size = `${screen.width} x ${screen.height}`;
    const boxes = [];
    for (const index of CREDIT_DILEMMAS) {
      const page = await openPlayPage(screen, index);
      const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
      await addOtherVotes(dilemmas[index]);
      boxes.push(await getSceneBox(page));
      await page.getByRole("button", { name: /Leave it/ }).click();
      await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
      const { credit, doNothing } = starterDilemmas[index];
      await page.locator("main").getByText(doNothing.outcome, { exact: true }).waitFor();
      await page.getByText("Only 20% would do the same. 5 votes.", { exact: true }).waitFor();
      assert.equal(
        await page.getByText(credit ?? /^(By|Based on) /, { exact: true }).count(),
        credit ? 1 : 0,
      );
      boxes.push(await getSceneBox(page));
      await page.context().close();
    }
    for (const box of boxes) {
      assert.deepEqual(box, { ...boxes[0], scroll: 0 }, size);
    }
  }
});

test("the line about each answer has 2 rows at most, and the share under it one", async () => {
  const outcomes = starterDilemmas.flatMap(({ doNothing, pullTheLever }) => [
    doNothing.outcome,
    pullTheLever.outcome,
  ]);
  for (const screen of [...PHONES, { width: 640, height: 800 }, { width: 1280, height: 800 }]) {
    const page = await openPlayPage(screen);
    await page.getByRole("button", { name: /Pull it/ }).click();
    await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
    const line = page.locator("main").getByText(starterDilemmas[0].pullTheLever.outcome);
    const tooLong = await line.evaluate((element, texts) => {
      const countRows = (text) => text.offsetHeight / parseFloat(getComputedStyle(text).lineHeight);
      const share = element.parentElement.querySelector(":scope > div > p");
      share.textContent = "Only 40% would do the same. 1130 votes.";
      const isNarrow = window.innerWidth < 640;
      return texts.filter((text) => {
        element.textContent = text;
        return countRows(element) > (isNarrow ? 2.1 : 1.1) || countRows(share) > 1.1;
      });
    }, outcomes);
    assert.deepEqual(tooLong, [], `${screen.width}px`);
    await page.context().close();
  }
});

for (const phone of PHONES) {
  const size = `${phone.width} x ${phone.height}`;

  // The first vote of a dilemma gives the widest percent: 100%.
  test(`the cards keep their size and place at a vote of 100% on ${size}`, async () => {
    for (const answer of [/Leave it/, /Pull it/]) {
      const page = await openPlayPage(phone);
      const boxesBefore = await getCardBoxes(page);
      // Only this vote counts, so each answer gets its 100%.
      await Vote.destroy({ where: {} });
      await page.getByRole("button", { name: answer }).tap();
      await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
      assert.match(await page.getByRole("button", { name: answer }).innerText(), /100%/);
      assert.deepEqual(await getCardBoxes(page), boxesBefore);
      await page.context().close();
    }
  });
}

test("a long press on an answer selects no text, also after the vote", async () => {
  const page = await openPlayPage({ width: 390, height: 844 });
  const getSelectable = () =>
    page
      .locator(CARDS)
      .evaluateAll((cards) => cards.map((card) => getComputedStyle(card).userSelect));
  assert.deepEqual(await getSelectable(), ["none", "none"]);
  await page.getByRole("button", { name: /Pull it/ }).tap();
  await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
  assert.deepEqual(await getSelectable(), ["none", "none"]);
  await page.context().close();
});

// The answer of the server is there long before the hit. It tells nothing until then.
test("the percent on the cards waits for the hit, like the words of the result", async () => {
  const page = await openPlayPage({ width: 1280, height: 800 });
  const answer = page.waitForResponse("**/votes");
  await page.getByRole("button", { name: /Pull it/ }).tap();
  await answer;
  // What a person sees in each frame, until some frames after the result.
  const frames = await page.evaluate(async () => {
    const isVisible = (element) => getComputedStyle(element).visibility === "visible";
    const frames = [];
    while (frames.filter(({ hasWords }) => hasWords).length < 5) {
      await new Promise(requestAnimationFrame);
      const buttons = [...document.querySelectorAll("main button")];
      const next = buttons.find((button) => button.textContent.includes("Next dilemma"));
      const percents = buttons.flatMap((button) => [...button.querySelectorAll(".tabular-nums")]);
      frames.push({
        hasWords: next !== undefined && isVisible(next),
        percents: percents.filter(isVisible).length,
      });
    }
    return frames;
  });
  assert.ok(frames.some(({ hasWords }) => !hasWords));
  assert.deepEqual(
    frames.filter(({ hasWords, percents }) => percents !== (hasWords ? 2 : 0)),
    [],
  );
  await page.context().close();
});

test("on a phone the result takes the place of the question, and the button is under the answers", async () => {
  for (const phone of [...PHONES, ...PHONES_ON_THEIR_SIDE]) {
    const size = `${phone.width} x ${phone.height}`;
    const page = await openPlayPage(phone);
    const getBox = (locator) => locator.boundingBox();
    const question = await getBox(page.locator("h1"));
    await page.getByRole("button", { name: /Pull it/ }).tap();
    const button = page.getByRole("button", { name: /Next dilemma/ });
    await button.waitFor();
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector("h1").parentElement).opacity === "0",
    );
    const result = await getBox(
      page.locator("main").getByText(starterDilemmas[0].pullTheLever.outcome, { exact: true }),
    );
    const cards = await getCardBoxes(page);
    const next = await getBox(button);
    assert.ok(result.y > question.y - 20 && result.y < question.y + question.height, size);
    assert.ok(next.y > cards[0].top + cards[0].height, size);
    assert.ok(next.y + next.height <= phone.height, size);
    await page.context().close();
  }
});

// The texts of both cards that run out of their own box or out of the card.
function findCutTexts(page) {
  return page.locator(CARDS).evaluateAll((cards) =>
    cards.flatMap((card) => {
      const edge = card.getBoundingClientRect();
      const parts = [...card.querySelectorAll("span:not(.sr-only)")];
      return (
        parts
          .filter((part) => part.textContent && !part.closest(".sr-only"))
          // A part that this screen does not have.
          .filter((part) => part.getClientRects().length > 0)
          .filter((part) => {
            const { left, right, top, bottom } = part.getBoundingClientRect();
            const isOut =
              left < edge.left || right > edge.right || top < edge.top || bottom > edge.bottom;
            return isOut || (part.scrollWidth > part.clientWidth + 1 && part.clientWidth > 0);
          })
          .map((part) => part.textContent)
      );
    }),
  );
}

// True when no line of the question is out of sight.
function isQuestionWhole(page) {
  return page.evaluate(() => {
    const question = document.querySelector("h1").getBoundingClientRect();
    const main = document.querySelector("main").getBoundingClientRect();
    return question.top >= main.top && question.bottom <= main.bottom;
  });
}

for (const window of [
  ...PHONES,
  ...SMALL_WINDOWS,
  ...BIG_TEXTS,
  { width: 640, height: 800 },
  { width: 1280, height: 800 },
]) {
  const font = window.font ? ` with a font of ${window.font}px` : "";
  const text = window.text ? ` with text at ${window.text}%` : "";
  const size = `${window.width} x ${window.height}${font}${text}`;

  test(`every word of the answers fits on ${size}`, async () => {
    const page = await openPlayPage(window);
    assert.deepEqual(await findCutTexts(page), [], "before the vote");

    const labels = starterDilemmas
      .flatMap((dilemma) => [dilemma.doNothing.trackLabel, dilemma.pullTheLever.trackLabel])
      .map(describeTrack);
    // Puts the words for each track in the first card, and keeps the ones that are cut off.
    const firstCard = page.locator(CARDS).first();
    const cutLabels = await firstCard.evaluate((card, texts) => {
      const line = card.querySelector(".truncate");
      // On a phone the verb has a row of its own.
      const verbRow = card.querySelector("[aria-hidden]");
      const firstVerb = verbRow.textContent;
      const [verbPart, targetPart] = line.children;
      const firstTexts = [verbPart.textContent, targetPart.textContent];
      const cut = texts.filter(({ verb, target }) => {
        verbPart.textContent = `${verb} `;
        targetPart.textContent = target;
        verbRow.textContent = verb;
        const isVerbCut = verbRow.offsetWidth > verbRow.parentElement.clientWidth;
        return isVerbCut || line.scrollWidth > line.clientWidth;
      });
      verbRow.textContent = firstVerb;
      [verbPart.textContent, targetPart.textContent] = firstTexts;
      return cut;
    }, labels);
    assert.deepEqual(cutLabels, []);

    await Vote.destroy({ where: {} });
    await page.getByRole("button", { name: /Pull it/ }).click();
    await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
    assert.deepEqual(await findCutTexts(page), [], "after the vote");
    const sideways = await page.evaluate(() => {
      const main = document.querySelector("main");
      return main.scrollWidth - main.clientWidth;
    });
    assert.equal(sideways, 0);
    await page.context().close();
  });
}

test("on a phone on its side, the whole question is in view on every dilemma", async () => {
  for (const screen of [
    { width: 667, height: 375 },
    { width: 844, height: 390 },
  ]) {
    const page = await openPlayPage(screen);
    for (const number of [1, 2, 3]) {
      await page.getByText(`Dilemma ${number} of ${starterDilemmas.length}`).waitFor();
      assert.equal(await isQuestionWhole(page), true, `${screen.width}, dilemma ${number}`);
      await page.getByRole("button", { name: /Pull it/ }).click();
      await page.getByRole("button", { name: /Next dilemma/ }).click();
    }
    await page.context().close();
  }
});

test("on a phone on its side, Play is on the first screen of the front page", async () => {
  const page = await browser.newPage({ viewport: { width: 667, height: 375 } });
  await page.goto(origin);
  const play = await page.getByRole("link", { name: "Play" }).boundingBox();
  assert.ok(play.y + play.height <= 375, `its lower side is at ${play.y + play.height}px`);
  await page.close();
});

test("there is no hole between the scene and what is under it", async () => {
  for (const viewport of BIG_SCREENS) {
    for (const deviceScaleFactor of [1, 1.5, 2]) {
      const page = await browser.newPage({ viewport, deviceScaleFactor });
      for (const [path, next] of [
        ["/", 'main a[href="/play"]'],
        ["/play", "main h1"],
      ]) {
        await page.goto(`${origin}${path}`);
        await page.locator(next).waitFor();
        const gap = await page.evaluate((selector) => {
          const scene = document.querySelector(".scene-window").getBoundingClientRect();
          return document.querySelector(selector).getBoundingClientRect().top - scene.bottom;
        }, next);
        const place = `${path} at ${viewport.width} x ${viewport.height}, ${deviceScaleFactor}x`;
        assert.ok(gap >= 0 && gap < BIGGEST_GAP, `${place}: ${gap}px`);
      }
      await page.close();
    }
  }
});
