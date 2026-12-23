// Check the questions whose text says what a person does (client/src/components/scene/cast/acts.js), in the
// built game in Chrome. The one who begs cries from the first frame and never calms down before the vote, and
// so do the brother and his husband, one on each track. The mom who shouts has a speech bubble: it comes after
// the tram, covers no doll, tram or edge on any screen, can be read by day and by night, and goes at the vote.
// The same tracks without the key show nothing of it. It uses a database in memory.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  createDilemma,
  OTHER_SIDE,
  resetVoteLimit,
  startGame,
  stopGame,
  waitForPictures,
} from "../scripts/start-game.js";
import starterDilemmas from "../server/src/db/dilemmas.json" with { type: "json" };
import { DESKTOP, PHONE, SMALL_PHONE } from "./helpers/screens.js";
import { getAnswer, holdRequests, waitForDrive } from "./helpers/steps.js";

const SCREENS = [
  DESKTOP,
  { width: 1280, height: 720 },
  { width: 820, height: 1180 },
  { width: 440, height: 820 },
  SMALL_PHONE,
  { width: 820, height: 440 },
  { width: 667, height: 375 },
];
// The window of the scene fades out over this share of its width and its height at each edge (scene.css).
const SOFT_EDGE = { x: 0.04, y: 0.03 };
// Text needs this contrast.
const LEAST_CONTRAST = 4.5;
// The person on the side track needs this long for one try to get loose and the rest after it (wriggle.js).
const WHOLE_TRY_MS = 3300;
// The bubble is there this long after the tram has arrived.
const BUBBLE_MS = 600;

let browser;
let origin;
// The questions in play order. NO_KEY has the tracks of "mom-shouts" and no key, as from the admin.
let dilemmas;
const NO_KEY = 3;
const BOTH_BEG = 4;

async function addStarter(key) {
  const { text, doNothing, pullTheLever } = starterDilemmas.find((item) => item.key === key);
  dilemmas.push(await createDilemma(text, doNothing, pullTheLever, { key }));
}

before(async () => {
  ({ browser, origin } = await startGame());
  dilemmas = [];
  for (const key of ["one-begs", "strangers-or-mom", "mom-shouts"]) {
    await addStarter(key);
  }
  const { doNothing, pullTheLever } = starterDilemmas.find(({ key }) => key === "mom-shouts");
  dilemmas.push(await createDilemma("From the admin?", doNothing, pullTheLever));
  await addStarter("brother-or-husband");
  await addStarter("classic");
});

after(stopGame);

// A new player on the question at index: the ones before it are answered.
async function openQuestion(index, { screen = DESKTOP, prepare = () => {}, ...options } = {}) {
  await resetVoteLimit();
  const context = await browser.newContext({ viewport: screen, ...options });
  for (const dilemma of dilemmas.slice(0, index)) {
    const response = await context.request.post(`${origin}/api/dilemmas/${dilemma.id}/votes`, {
      data: { optionId: dilemma.Options[0].id },
    });
    assert.ok(response.ok(), `the vote gets ${response.status()}`);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await prepare(page);
  await page.goto(`${origin}/play`);
  await getAnswer(page, "top").waitFor();
  return page;
}

// The picture that each doll of the round shows now, each once: "calm", or "calm and crying".
function getFacesInPage(side) {
  const dolls = document.querySelectorAll(
    `.scene-round .scene-item[data-side="${side}"] .scene-doll-pictures`,
  );
  const faces = [...dolls].map((doll) =>
    [...doll.children]
      .filter((image) => getComputedStyle(image).opacity > 0.01)
      .map((image) => (image.hasAttribute("href") ? image.dataset.face : "not loaded"))
      .join(" and "),
  );
  return [...new Set(faces)].join(", ");
}

function getFaces(page, side) {
  return page.evaluate(getFacesInPage, side);
}

// The pictures of a face come one after the other, and a busy computer takes longer for them.
async function waitForFace(page, side, face) {
  const end = Date.now() + 1000;
  while ((await getFaces(page, side)) !== face) {
    assert.ok(Date.now() < end, `${await getFaces(page, side)}, not ${face}`);
    await page.waitForTimeout(20);
  }
}

// Notes every face of the people on these tracks, from now on.
async function recordFaces(page, sides = ["bottom"]) {
  await page.evaluate(
    ([source, sides]) => {
      const getFaces = new Function(`return ${source}`)();
      window.seenFaces = new Set();
      (function look() {
        sides.forEach((side) => window.seenFaces.add(getFaces(side)));
        requestAnimationFrame(look);
      })();
    },
    [getFacesInPage.toString(), sides],
  );
}

function getSeenFaces(page) {
  return page.evaluate(() => [...window.seenFaces]);
}

// How far the person on the side track is turned on average, in degrees, over a whole try to get loose with
// its rest.
function getTurn(page) {
  return page.evaluate(async (ms) => {
    const doll = document.querySelector(
      '.scene-round .scene-item[data-side="bottom"] .scene-twist',
    );
    const end = performance.now() + ms;
    const turns = [];
    while (performance.now() < end) {
      const { a, b } = doll.getScreenCTM();
      turns.push(Math.abs((Math.atan2(b, a) * 180) / Math.PI));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return turns.reduce((sum, turn) => sum + turn, 0) / turns.length;
  }, WHOLE_TRY_MS);
}

// 1 when the bubble shows, 0 when it does not, or when there is none.
function getBubbleOpacity(page) {
  return page.evaluate(() => {
    const bubble = document.querySelector(".scene-shout");
    if (!bubble) {
      return 0;
    }
    const [words] = bubble.children;
    return getComputedStyle(bubble).opacity * getComputedStyle(words).opacity;
  });
}

test("the one who begs cries before any other picture of the dolls loads", async () => {
  let letGo;
  const page = await openQuestion(0, {
    prepare: async (page) => {
      letGo = await holdRequests(page, /\/dolls\/.+\/(scared|watching|relieved)-/);
    },
  });
  await recordFaces(page);
  await page.waitForTimeout(700);
  assert.deepEqual(await getSeenFaces(page), ["crying"]);
  letGo();
  await page.context().close();
});

for (const { key, index, face } of [
  { key: "one-begs", index: 0, face: "crying" },
  { key: "mom-shouts", index: 2, face: "scared" },
]) {
  test(`${key}: the face is never calmer before the vote, and pointing gives more wriggle`, async () => {
    const page = await openQuestion(index);
    await waitForPictures(page);
    assert.equal(await getFaces(page, "top"), "calm");
    await recordFaces(page);
    const turn = await getTurn(page);

    await getAnswer(page, "top").hover();
    await page.waitForTimeout(500);
    assert.equal(await getFaces(page, "top"), "scared");
    await getAnswer(page, "bottom").hover();
    const turnInDanger = await getTurn(page);
    assert.ok(turnInDanger > turn * 1.4, `${turnInDanger} degrees, and ${turn} before`);
    // Away, until the time of a "phew" is over.
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1200);
    assert.deepEqual(await getSeenFaces(page), [face]);
    await page.context().close();
  });

  test(`${key}: at a pull they look at the tram, and when the others die they cry`, async () => {
    for (const side of ["bottom", "top"]) {
      const page = await openQuestion(index);
      await waitForPictures(page);
      await getAnswer(page, side).click();
      await waitForDrive(page);
      if (side === "bottom") {
        await waitForFace(page, "bottom", "watching");
      } else {
        await page.waitForTimeout(150);
        assert.equal(await getFaces(page, "bottom"), face);
      }
      await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
      await page.waitForTimeout(500);
      if (side === "top") {
        assert.equal(await getFaces(page, "bottom"), "crying");
      }
      await page.context().close();
    }
  });
}

test("the brother and his husband both cry, from the first frame until the one who is left", async () => {
  for (const side of ["top", "bottom"]) {
    const other = OTHER_SIDE[side];
    const page = await openQuestion(BOTH_BEG);
    await recordFaces(page, ["top", "bottom"]);
    await waitForPictures(page);
    for (const pointed of ["top", "bottom"]) {
      await getAnswer(page, pointed).hover();
      await page.waitForTimeout(500);
    }
    // Away, until the time of a "phew" is over.
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1200);
    assert.deepEqual(await getSeenFaces(page), ["crying"]);

    await getAnswer(page, side).click();
    await waitForDrive(page);
    await page.waitForTimeout(150);
    assert.equal(await getFaces(page, side), "watching");
    assert.equal(await getFaces(page, other), "crying");
    await page.getByRole("button", { name: /Next dilemma/ }).waitFor();
    await page.waitForTimeout(500);
    assert.equal(await getFaces(page, other), "crying");
    await page.context().close();
  }
});

for (const [index, name] of [
  [1, "the question before the shout"],
  [NO_KEY, "a question without a key"],
]) {
  test(`${name}: the mom is calm and silent`, async () => {
    const page = await openQuestion(index);
    await waitForPictures(page);
    assert.equal(await getFaces(page, "bottom"), "calm");
    assert.equal(await page.locator(".scene-shout").count(), 0);
    await getAnswer(page, "bottom").hover();
    await page.waitForTimeout(700);
    await recordFaces(page);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1200);
    assert.ok((await getSeenFaces(page)).includes("relieved"));
    assert.equal(await getFaces(page, "bottom"), "calm");
    await page.context().close();
  });
}

// Where the bubble is, and the first thing that it covers or almost covers, or null. Runs in the page.
function measureBubble([softEdge, room]) {
  const getBox = (element) => element.getBoundingClientRect();
  const bubble = document.querySelector(".toy-bubble");
  const box = getBox(bubble);
  const view = getBox(document.querySelector(".scene-window"));
  const things = [
    ...document.querySelectorAll(
      ".scene-round .scene-doll-pictures, .scene-tram-picture, .scene-player-frame",
    ),
  ];
  const covered = things.find((thing) => {
    const other = getBox(thing);
    return (
      other.left < box.right + room &&
      other.right > box.left - room &&
      other.top < box.bottom + room &&
      other.bottom > box.top - room
    );
  });
  return {
    text: bubble.textContent,
    fontSize: parseFloat(getComputedStyle(bubble).fontSize),
    covers: covered?.getAttribute("class") ?? null,
    isInWindow:
      box.left > view.left + view.width * softEdge.x &&
      box.right < view.right - view.width * softEdge.x &&
      box.top > view.top + view.height * softEdge.y &&
      box.bottom < view.bottom - view.height * softEdge.y,
  };
}

for (const screen of SCREENS) {
  test(`the bubble covers nobody and no edge at ${screen.width} x ${screen.height}`, async () => {
    const page = await openQuestion(2, { screen });
    await waitForPictures(page);
    await page.waitForTimeout(BUBBLE_MS);
    // Also while the mom and the people above her wriggle the most.
    for (const side of ["top", "bottom"]) {
      await getAnswer(page, side).hover();
      for (let look = 0; look < 12; look++) {
        const { text, fontSize, covers, isInWindow } = await page.evaluate(measureBubble, [
          SOFT_EDGE,
          1,
        ]);
        assert.equal(text, "Pull it!");
        assert.ok(fontSize >= 14, `the words are ${fontSize} px`);
        assert.equal(covers, null);
        assert.ok(isInWindow, "the edge cuts the bubble");
        await page.waitForTimeout(90);
      }
    }
    await page.context().close();
  });
}

// The contrast of two colors, as in WCAG. Each is "rgb(r, g, b)".
function getContrast(colors) {
  const [light, dark] = colors
    .map((color) => {
      const [r, g, b] = color.match(/\d+/g).map((part) => {
        const value = part / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    })
    .sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

test("somebody who begs or shouts wriggles a bit more than a calm person", async () => {
  const turns = [];
  for (const index of [0, 1, 2]) {
    const page = await openQuestion(index);
    await waitForPictures(page);
    turns.push(await getTurn(page));
    await page.context().close();
  }
  const [begs, calm, shouts] = turns;
  assert.ok(begs > calm * 1.2 && shouts > calm * 1.2, `they turn ${turns} degrees`);
});

test("the bubble can be read by day and by night", async () => {
  for (const colorScheme of ["light", "dark"]) {
    const page = await openQuestion(2, { colorScheme });
    const colors = await page.locator(".toy-bubble").evaluate((bubble) => {
      const { fill } = getComputedStyle(bubble.querySelector("svg"));
      return [getComputedStyle(bubble).color, fill];
    });
    const contrast = getContrast(colors);
    assert.ok(contrast >= LEAST_CONTRAST, `${contrast} in ${colorScheme}`);
    await page.context().close();
  }
});

test("the bubble comes after the tram, stays while the player points, and goes at the vote", async () => {
  const page = await openQuestion(1);
  await waitForPictures(page);
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: /Next dilemma/ }).click();
  await page.locator(".scene-rider").waitFor({ state: "attached" });
  // The most that the bubble shows until the player is at the lever.
  const mostOnTheWay = await page.evaluate(async () => {
    let most = 0;
    while (document.querySelector(".scene-rider")) {
      const words = document.querySelector(".toy-bubble");
      most = Math.max(most, words ? getComputedStyle(words).opacity : 0);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return most;
  });
  assert.equal(mostOnTheWay, 0);
  await page.waitForTimeout(BUBBLE_MS);
  assert.equal(await getBubbleOpacity(page), 1);
  for (const side of ["top", "bottom"]) {
    await getAnswer(page, side).hover();
    await page.waitForTimeout(200);
    assert.equal(await getBubbleOpacity(page), 1);
  }
  await getAnswer(page, "bottom").click();
  await page.waitForTimeout(400);
  assert.equal(await getBubbleOpacity(page), 0);
  await page.context().close();
});

test("after a turn of the phone she shouts on at once", async () => {
  const page = await openQuestion(1, { screen: PHONE });
  await waitForPictures(page);
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: /Next dilemma/ }).click();
  const isShouting = () => {
    const words = document.querySelector(".toy-bubble");
    return words !== null && getComputedStyle(words).opacity === "1";
  };
  await page.waitForFunction(isShouting);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(BUBBLE_MS);
  assert.ok(await page.evaluate(isShouting));
  await page.context().close();
});

test("an answer while the tram still comes: no bubble flashes up", async () => {
  const page = await openQuestion(1);
  await waitForPictures(page);
  await getAnswer(page, "top").click();
  await page.getByRole("button", { name: /Next dilemma/ }).click();
  await page.locator(".scene-rider").waitFor({ state: "attached" });
  await getAnswer(page, "top").click();
  await page.locator(".scene-shout").waitFor({ state: "attached" });
  const most = await page.evaluate(async () => {
    const bubble = document.querySelector(".scene-shout");
    const isOver = () => bubble.classList.contains("is-over");
    let most = 0;
    let end = Infinity;
    while (performance.now() < end) {
      const opacity =
        getComputedStyle(bubble).opacity * getComputedStyle(bubble.children[0]).opacity;
      most = Math.max(most, opacity);
      if (isOver() && end === Infinity) {
        end = performance.now() + 600;
      }
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    return most;
  });
  assert.ok(most < 0.1, `it shows with an opacity of ${most}`);
  await page.context().close();
});

test("with reduced motion the bubble just shows, and goes at once", async () => {
  const page = await openQuestion(2, { reducedMotion: "reduce" });
  assert.equal(await getBubbleOpacity(page), 1);
  const animations = await page.evaluate(
    () => document.querySelector(".scene-shout").getAnimations({ subtree: true }).length,
  );
  assert.equal(animations, 0);
  await waitForPictures(page);
  await getAnswer(page, "top").click();
  await page.locator(".scene-shout.is-over").waitFor({ state: "attached" });
  assert.equal(await getBubbleOpacity(page), 0);
  await page.context().close();
});

test("after a vote that fails, the mom shouts again", async () => {
  const page = await openQuestion(2, {
    prepare: (page) => page.route("**/votes", (route) => route.abort()),
  });
  await waitForPictures(page);
  await getAnswer(page, "top").click();
  await page.getByText(/Could not reach the server/).waitFor();
  await page.waitForTimeout(BUBBLE_MS);
  assert.equal(await getBubbleOpacity(page), 1);
  await page.context().close();
});

test("a screen reader hears the words once, in the question", async () => {
  const page = await openQuestion(2);
  const tree = await page.locator("main").ariaSnapshot();
  assert.equal(tree.match(/Pull it!/g).length, 1);
  await page.context().close();
});
