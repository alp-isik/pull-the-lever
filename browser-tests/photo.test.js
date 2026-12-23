// Check in Chrome the group photo at the top of the end screen: everyone the player hit stands on it, the board
// counts them, nobody is cut off or under the board, and nobody pops in alone. Also when its pictures load, and
// the picture to share. It uses a fresh database in memory.
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import {
  createDilemma,
  resetVoteLimit,
  sequelize,
  startGame,
  stopGame,
  updateDilemma,
} from "../scripts/start-game.js";
import starterDilemmas from "../server/src/db/dilemmas.json" with { type: "json" };
import { DESKTOP, PHONE_ON_ITS_SIDE, SMALL_PHONE } from "./helpers/screens.js";

const SCREENS = [
  DESKTOP,
  { width: 1920, height: 1080 },
  { width: 440, height: 820 },
  SMALL_PHONE,
  PHONE_ON_ITS_SIDE,
];

let browser;
let origin;
let page;

before(async () => {
  ({ browser, origin } = await startGame());
});

afterEach(() => page.context().close());

after(stopGame);

// Fills the game with the starter dilemmas, and opens a page of a new player.
async function startNewGame({ viewport = DESKTOP, ...options } = {}) {
  await sequelize.sync({ force: true });
  await resetVoteLimit();
  for (const { text, doNothing, pullTheLever, key, credit } of starterDilemmas) {
    await createDilemma(text, doNothing, pullTheLever, { key, credit });
  }
  const context = await browser.newContext({ viewport, colorScheme: "light", ...options });
  page = await context.newPage();
  page.setDefaultTimeout(8000);
}

// Pulls the lever in the dilemmas with these keys and leaves it in the others, without the page.
// except: the key of a dilemma that gets no vote. One from the admin page has the key null.
async function answer(pulledKeys, except) {
  const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  for (const { id, key, options } of dilemmas) {
    if (key !== except) {
      const data = { optionId: options[pulledKeys.includes(key) ? 1 : 0].id };
      const vote = await page.request.post(`${origin}/api/dilemmas/${id}/votes`, { data });
      assert.equal(vote.status(), 200);
    }
  }
}

const photo = () => page.locator(".photo");
const dolls = () => page.locator(".photo-doll");

async function openEndScreen() {
  await page.goto(`${origin}/play`);
  await dolls().first().waitFor();
}

async function getBoard() {
  const lines = await page.locator(".photo-board p").allTextContents();
  return lines.map((line) => line.replaceAll("\u00a0", " "));
}

// How many of each doll and thing the photo shows, such as { "tied/baby": 1 }.
function countToys() {
  return page.locator(".photo-toy").evaluateAll((images) => {
    const counts = {};
    for (const { src } of images) {
      const [, name] =
        src.match(/dolls\/(.+)\/standing/) ??
        src.match(/scene\/((?:things|player)\/.+?)-\w{8}\./) ??
        [];
      if (name) {
        counts[name] = (counts[name] ?? 0) + 1;
      }
    }
    return counts;
  });
}

// Pulls for the dog, the money, the car both times, the boss, mom and the player. What the trolley hits
// then, counted by hand from dilemmas.json: 1 person, an old lady, a baby, 3 strangers, the boss, a CEO, a
// teenager, the money, a firefighter, the car, the car again, 5 strangers, the husband, the dog, a dog hater,
// 1 who begs, 5 strangers, mom, 3 people, 5 people and the player.
const MIXED_PULLS = [
  ...["classic", "grandma-or-baby", "robber-or-boss", "homeless-or-ceo", "workers-or-teenager"],
  ...["stranger-or-money", "stranger-or-car", "ex-or-car", "family-or-strangers"],
  ...["brother-or-husband", "strangers-or-dog", "dogs-or-hater", "one-begs", "mom-shouts"],
  "you-on-the-track",
];
const MIXED_BOARD = [
  "You hit 32 people, a dog and yourself.",
  "Also your ex's car twice and a million dollars.",
];

test("everyone the player hit is on the photo, and the board counts them", async () => {
  await startNewGame();
  await answer(MIXED_PULLS);
  await openEndScreen();

  assert.deepEqual(await getBoard(), MIXED_BOARD);
  assert.deepEqual(await countToys(), {
    // The first person is doll-6, the 5 strangers of the family question are doll-6 to doll-2, and the others on the
    // main track doll-1 to doll-3 or doll-5. The husband and the dog hater have a doll of their own.
    ...{ "tied/doll-1": 4, "tied/doll-2": 5, "tied/doll-3": 5, "tied/doll-4": 3, "tied/doll-5": 3 },
    ...{ "tied/influencer-2": 1, "tied/influencer-3": 1 },
    ...{ "tied/doll-6": 2, "tied/grandma": 1, "tied/baby": 1, "tied/ceo": 1, "tied/teenager": 1 },
    ...{ "tied/firefighter": 1, "tied/dog": 1, "tied/boss": 1, "tied/beggar": 1 },
    ...{ "tied/mother": 1, "untied/you": 1 },
    ...{ "things/car-wreck": 1, "things/bag-burst": 1, "player/lever-pulled": 1 },
  });
  assert.equal(await page.locator(".photo-tag").innerText(), "YOU");
});

test("a player who never pulled stands next to the photo, alive", async () => {
  await startNewGame();
  await answer([]);
  await openEndScreen();
  assert.deepEqual(await getBoard(), ["You hit 51 people and 5 dogs.", "The money is fine."]);
  assert.equal(await dolls().count(), 56);
  assert.equal((await countToys())["player/rest"], 1);
  assert.equal(await page.locator(".photo-tag").count(), 0);
});

test("on every screen, nobody is cut off or behind the board, and nothing runs out of the page", async () => {
  await startNewGame();
  await answer(MIXED_PULLS);
  await openEndScreen();
  for (const viewport of SCREENS) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(100);
    const problems = await page.evaluate(() => {
      const box = document.querySelector(".photo").getBoundingClientRect();
      const board = document.querySelector(".photo-board").getBoundingClientRect();
      const toys = [...document.querySelectorAll(".photo-toy")]
        .filter(({ src }) => /dolls|things/.test(src))
        .map((image) => ({ name: image.src, ...image.getBoundingClientRect().toJSON() }));
      const main = document.querySelector("main");
      return [
        ...toys.filter(({ left, right }) => left < box.left || right > box.right),
        ...toys.filter(({ top, bottom }) => top < box.top || bottom > box.bottom),
        // The car and the money can lie next to the board.
        ...toys.filter(
          ({ left, right, bottom }) =>
            bottom > board.top + 2 && right > board.left && left < board.right,
        ),
        ...(main.scrollWidth > main.clientWidth ? ["the page is too wide"] : []),
      ];
    });
    assert.deepEqual(problems, [], `${viewport.width} x ${viewport.height}`);
  }
});

test("a screen reader hears who is there, and the board with the heading", async () => {
  await startNewGame();
  await answer(["you-on-the-track"]);
  await openEndScreen();
  const label = await photo().getByRole("img").getAttribute("aria-label");
  assert.match(
    label,
    /^A group photo of everyone you hit, standing in rows with X eyes: you, your grandma, your ex, your brother, 34 strangers/,
  );
  const described = await page.evaluate(() => {
    const id = document.querySelector("h1").getAttribute("aria-describedby");
    return document.getElementById(id).textContent;
  });
  assert.match(described, /^You hit 46 people, 5 dogs and yourself\./);
});

test("the photo shows when all its pictures are there, and also when one never comes", async () => {
  await startNewGame();
  await answer([]);
  let letGo;
  const isHeld = new Promise((resolve) => (letGo = resolve));
  await page.route("**/tied/homeless/standing-*", async (route) => {
    await isHeld;
    await route.abort();
  });
  await page.goto(`${origin}/play`);
  await page.getByText("You hit 51 people and 5 dogs.").waitFor();
  await page.waitForTimeout(500);
  assert.equal(await dolls().count(), 0);
  letGo();
  await dolls().first().waitFor();
  assert.equal(await dolls().count(), 56);
});

test("the last vote asks for the pictures, so the photo is there at once", async () => {
  await startNewGame({ reducedMotion: "reduce" });
  await answer(["you-on-the-track"], "classic-again");
  const urls = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto(`${origin}/play`);
  await page.getByText("Back to the start").first().waitFor();
  await page.waitForLoadState("networkidle");
  const getStanding = () => urls.filter((url) => url.includes("/standing-"));
  assert.deepEqual(getStanding(), []);

  await page.getByRole("button", { name: /Leave it/ }).click();
  await page.getByRole("button", { name: /See your results/ }).waitFor();
  await page.waitForLoadState("networkidle");
  const early = getStanding();
  assert.ok(early.some((url) => url.includes("untied/you")));
  await page.getByRole("button", { name: /See your results/ }).click();
  await dolls().first().waitFor();
  // Nothing more to load, and each picture came once.
  assert.deepEqual(getStanding(), early);
  assert.equal(new Set(early).size, early.length);
});

test("day and night: the photo changes with the page", async () => {
  await startNewGame({ colorScheme: "dark" });
  await answer([]);
  await openEndScreen();
  const getLand = () =>
    page
      .locator(".photo-land")
      .evaluateAll((all) => all.map((part) => part.style.backgroundImage).join(" "));
  assert.match(await getLand(), /hills\/night-1/);
  assert.doesNotMatch(await getLand(), /day-/);
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  // The land turns when its pictures are there.
  await page.waitForFunction(() => document.documentElement.dataset.pictures === "day");
  assert.match(await getLand(), /hills\/day-1/);
  assert.doesNotMatch(await getLand(), /night-/);
});

test("labels from the admin page: every doll and thing that they bring", async () => {
  await startNewGame();
  const dilemmas = await (await page.request.get(`${origin}/api/dilemmas`)).json();
  const pull = { trackLabel: "1 person", peopleOnTrack: 1 };
  for (const [index, [trackLabel, peopleOnTrack]] of [
    ["Man who tied them", 1],
    ["3 dogs", 3],
    ["Family of 5", 5],
    ["Red car", 1],
    ["Something new", 2],
  ].entries()) {
    const { id, text } = dilemmas[index];
    await updateDilemma(id, text, { trackLabel, peopleOnTrack }, pull);
  }
  await answer([]);
  await openEndScreen();
  // The first 5 starter dilemmas had 11 people on the main track, and now 8 people, 3 dogs and a car.
  assert.deepEqual(await getBoard(), ["You hit 48 people and 8 dogs.", "Also a car."]);
  const counts = await countToys();
  assert.equal(counts["tied/villain"], 1);
  assert.equal(counts["tied/dog"], 8);
  assert.equal(counts["things/car-wreck"], 1);
});

test("the picture to share is 1200 x 630, also at night, and says I", async () => {
  await startNewGame({ colorScheme: "dark", acceptDownloads: true });
  await answer(MIXED_PULLS);
  await page.addInitScript(() => {
    delete Navigator.prototype.canShare;
    navigator.clipboard.writeText = async () => {};
    // The texts that the page draws into the picture.
    window.drawnTexts = [];
    const { fillText } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...place) {
      window.drawnTexts.push(text.replaceAll("\u00a0", " "));
      return fillText.call(this, text, ...place);
    };
  });
  await openEndScreen();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save the photo" }).click(),
  ]);
  const chunks = [];
  for await (const chunk of await download.createReadStream()) {
    chunks.push(chunk);
  }
  const file = Buffer.concat(chunks);
  const url = `data:image/jpeg;base64,${file.toString("base64")}`;
  const picture = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = new OffscreenCanvas(1, 1);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    return {
      size: [image.width, image.height],
      corner: [...context.getImageData(0, 0, 1, 1).data],
    };
  }, url);
  assert.deepEqual(picture.size, [1200, 630]);
  // The paper of the day.
  assert.ok(picture.corner.every((value) => value > 235));
  assert.ok(file.length < 500000, `${file.length} bytes`);
  assert.deepEqual(await page.evaluate(() => window.drawnTexts), [
    "I hit 32 people, a dog and myself.",
    "Also my ex's car twice and a million dollars.",
    "ME",
    "Pull the Lever",
    "Does what mom says.",
  ]);
});
