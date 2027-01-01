// Check in Chrome the group photo at the top of the end screen: everyone the player hit stands on it, the board
// counts them, nobody is cut off or under the board, and nobody pops in alone. Also when its pictures load, and
// the picture to share. It uses a fresh database in memory.
import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import {
  addStarterDilemmas,
  resetVoteLimit,
  sequelize,
  startGame,
  stopGame,
  updateDilemma,
} from "../scripts/start-game.js";
import { getBackdrop } from "../client/src/components/scene/land/backdrops.js";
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
  await addStarterDilemmas();
  const context = await browser.newContext({ viewport, colorScheme: "light", ...options });
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.addInitScript(recordDrawing);
}

// The photo is a canvas, so this keeps what the page draws on it, in window.drawing, from the start of the last drawing:
// { src, x, y, width, height } of each picture, and { src } of each one that repeats. At night a toy is a copy of its
// picture on a canvas, which gets the address of what was drawn on it.
function recordDrawing() {
  window.drawing = [];
  const { drawImage, createPattern, createLinearGradient } = CanvasRenderingContext2D.prototype;
  const isPhoto = ({ canvas }) => canvas.isConnected;
  const getSrc = (image) => image.src ?? image.dataset.src;
  const add = (part) => window.drawing.push(part);
  Object.assign(CanvasRenderingContext2D.prototype, {
    drawImage(image, x, y, width, height) {
      const src = getSrc(image);
      if (isPhoto(this)) {
        add({ src, x, y, width, height });
      } else if (src) {
        this.canvas.dataset.src = src;
      }
      return drawImage.apply(this, arguments);
    },
    createPattern(image, repetition) {
      if (isPhoto(this)) {
        add({ src: getSrc(image) });
      }
      return createPattern.call(this, image, repetition);
    },
    // Each drawing starts with the sky, the only one that goes over into another color.
    createLinearGradient(...line) {
      if (isPhoto(this)) {
        window.drawing = [];
      }
      return createLinearGradient.apply(this, line);
    },
  });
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
const countDolls = () =>
  page.evaluate(() => window.drawing.filter(({ src }) => src?.includes("/standing-")).length);

async function waitForDolls() {
  await page.waitForFunction(() => window.drawing.some(({ src }) => src?.includes("/standing-")));
}

async function openEndScreen() {
  await page.goto(`${origin}/play`);
  await waitForDolls();
}

async function getBoard() {
  const lines = await page.locator(".photo-board p").allTextContents();
  return lines.map((line) => line.replaceAll("\u00a0", " "));
}

// How many of each doll and thing the photo shows, such as { "tied/baby": 1 }.
function countToys() {
  return page.evaluate(() => {
    const counts = {};
    for (const { src = "" } of window.drawing) {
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
// then, counted by hand from dilemmas.json: 1 person, an old lady, a baby, the boss, the money, the husband, the car,
// the car again, a CEO, the robot, a dog hater, the dog, 2 robot hunters, one of the two who say they
// are the human, a firefighter, 5 strangers, mom, 3 people, 5 people and the player.
const MIXED_PULLS = [
  ...["classic", "grandma-or-baby", "robber-or-boss", "homeless-or-ceo"],
  ...["stranger-or-money", "stranger-or-car", "ex-or-car", "stranger-or-robot-mom"],
  ...["brother-or-husband", "strangers-or-dog", "dogs-or-hater", "mom-shouts"],
  "you-on-the-track",
];
const MIXED_BOARD = [
  "You hit 25 people, a dog, a robot and yourself.",
  "Also your ex's car twice and a million dollars.",
];

test("everyone the player hit is on the photo, and the board counts them", async () => {
  await startNewGame();
  await answer(MIXED_PULLS);
  await openEndScreen();

  assert.deepEqual(await getBoard(), MIXED_BOARD);
  assert.deepEqual(await countToys(), {
    // The first person is doll-6, the one who says "I'm the human" doll-4, and the others on the main track doll-1 to
    // doll-3 or doll-5. The husband, the dog hater, the hunters and the robot have a doll of their own.
    ...{ "tied/doll-1": 3, "tied/doll-2": 3, "tied/doll-3": 3, "tied/doll-4": 3, "tied/doll-5": 2 },
    ...{ "tied/influencer-2": 1, "tied/influencer-3": 1, "tied/villain": 1, "tied/worker": 1 },
    ...{ "tied/doll-6": 1, "tied/grandma": 1, "tied/baby": 1, "tied/ceo": 1 },
    ...{ "tied/firefighter": 1, "tied/dog": 1, "tied/boss": 1, "tied/robot": 1 },
    ...{ "tied/mother": 1, "untied/you": 1 },
    ...{ "things/car-wreck": 1, "things/bag-burst": 1, "player/lever-pulled": 1 },
  });
  assert.equal(await page.locator(".photo-tag").innerText(), "YOU");
});

test("a player who never pulled stands next to the photo, alive", async () => {
  await startNewGame();
  await answer([]);
  await openEndScreen();
  assert.deepEqual(await getBoard(), ["You hit 43 people and 5 dogs.", "The money is fine."]);
  assert.equal(await countDolls(), 48);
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
      const toys = window.drawing
        .filter(({ src }) => /dolls|things/.test(src))
        .map(({ src, x, y, width, height }) => {
          const [left, top] = [box.left + x, box.top + y];
          return { name: src, left, top, right: left + width, bottom: top + height };
        });
      const main = document.querySelector("main");
      return [
        ...toys.filter(({ left, right }) => left < box.left || right > box.right),
        ...toys.filter(({ top, bottom }) => top < box.top || bottom > box.bottom),
        // The car and the money can lie next to the board.
        ...toys.filter(
          ({ left, right, bottom }) =>
            bottom > board.top + 2 && right > board.left && left < board.right,
        ),
        ...(toys.length < 28 ? [`only ${toys.length} toys`] : []),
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
    /^A group photo of everyone you hit, standing in rows with X eyes: you, your grandma, your brother, your ex, 29 strangers/,
  );
  const described = await page.evaluate(() => {
    const id = document.querySelector("h1").getAttribute("aria-describedby");
    return document.getElementById(id).textContent;
  });
  assert.match(described, /^You hit 38 people, 5 dogs and yourself\./);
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
  await page.getByText("You hit 43 people and 5 dogs.").waitFor();
  await page.waitForTimeout(500);
  assert.equal(await countDolls(), 0);
  letGo();
  await waitForDolls();
  // The homeless man leaves his place empty.
  assert.equal(await countDolls(), 47);
});

test("a picture that still loads leaves its place empty, and the photo gets it when it is there", async () => {
  await startNewGame();
  await answer([]);
  await page.addInitScript(() => {
    // The browser says so for a moment on a busy computer. The image has a size then, but gives no pattern.
    window.isLate = true;
    const { get } = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "complete");
    Object.defineProperty(HTMLImageElement.prototype, "complete", {
      get() {
        const isLate = window.isLate && this.isConnected && this.src.includes("/blades/day-");
        return !isLate && get.call(this);
      },
    });
    const { createPattern } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.createPattern = function (image, repetition) {
      return image.complete === false ? null : createPattern.call(this, image, repetition);
    };
  });
  const hasGrass = () =>
    page.evaluate(() => window.drawing.some(({ src }) => src?.includes("/ground/blades/day-")));
  await openEndScreen();
  assert.equal(await countDolls(), 48);
  assert.equal(await hasGrass(), false);
  await page.evaluate(() => {
    window.isLate = false;
    document
      .querySelector('.photo img[src*="/ground/blades/day-"]')
      .dispatchEvent(new Event("load"));
  });
  await page.waitForTimeout(200);
  assert.equal(await hasGrass(), true);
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
  await page.getByRole("button", { name: /See your verdict/ }).waitFor();
  await page.waitForLoadState("networkidle");
  const early = getStanding();
  assert.ok(early.some((url) => url.includes("untied/you")));
  await page.getByRole("button", { name: /See your verdict/ }).click();
  await waitForDolls();
  // Nothing more to load, and each picture came once.
  assert.deepEqual(getStanding(), early);
  assert.equal(new Set(early).size, early.length);
});

test("day and night: the photo changes with the page", async () => {
  await startNewGame({ colorScheme: "dark" });
  await answer([]);
  await openEndScreen();
  const land = getBackdrop("countryside");
  const getLand = () => page.evaluate(() => window.drawing.map(({ src }) => src).join(" "));
  assert.match(await getLand(), new RegExp(`${land}/night-1`));
  assert.doesNotMatch(await getLand(), /day-/);
  await page.getByRole("button", { name: "Switch to day mode" }).click();
  // The land turns when its pictures are there.
  await page.waitForFunction(() => document.documentElement.dataset.pictures === "day");
  await page.waitForFunction(
    (name) => window.drawing.some(({ src }) => src?.includes(name)),
    `${land}/day-1`,
  );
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
  assert.deepEqual(await getBoard(), ["You hit 42 people and 8 dogs.", "Also a car."]);
  const counts = await countToys();
  // The man who tied them, and one of the robot hunters.
  assert.equal(counts["tied/villain"], 2);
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
    "I hit 25 people, a dog, a robot and myself.",
    "Also my ex's car twice and a million dollars.",
    "ME",
    "Pull the Lever",
    "Absolute legend.",
  ]);
});

test("when the browser can not make the picture, only the text goes out, and no broken file", async () => {
  await startNewGame({ acceptDownloads: true });
  await answer(MIXED_PULLS);
  await page.addInitScript(() => {
    delete Navigator.prototype.canShare;
    navigator.clipboard.writeText = async () => {};
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(null);
  });
  await openEndScreen();
  const downloads = [];
  page.on("download", (download) => downloads.push(download.suggestedFilename()));
  await page.getByRole("button", { name: "Save the photo" }).click();
  await page.getByText("Copied. Paste it in a chat.").first().waitFor();
  assert.deepEqual(downloads, []);
});
