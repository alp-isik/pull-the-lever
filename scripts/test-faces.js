// Check the faces of the dolls in the built game in Chrome: calm, worried when the player points at
// the answer that hits them (mouse, keyboard or finger), calm again when the player points away,
// and crying after the first hit. It also checks that a doll does not jump when its face changes,
// and that a dilemma loads only the pictures of its own dolls. It uses a database in memory.
import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";

// The server reads its settings at import time.
process.env.DATABASE_FILE = ":memory:";
process.env.NODE_ENV = "test";
const { default: app } = await import("../server/src/app.js");
const { Option, sequelize } = await import("../server/src/models/index.js");
const { createDilemma } = await import("../server/src/services/dilemmas.js");

const LAPTOP = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
// Its page is taller than the screen, so a finger can scroll it.
const SMALL_PHONE = { viewport: { width: 320, height: 480 }, hasTouch: true, isMobile: true };
const ANSWERS = { top: /Leave it/, bottom: /Pull it/ };
const OTHER_SIDE = { top: "bottom", bottom: "top" };
// 12 roles, and the plain dolls of "5 people": 1 to 5 on the top track, 2 to 6 on the bottom one.
const ROLE_LABELS = [
  "The man who tied them",
  "1 railway worker",
  "1 selfie-taker",
  "1 child",
  "1 murderer",
  "1 bank robber",
  "1 surgeon",
  "1 cancer scientist",
  "1 aged 90",
  "A pregnant woman",
  "You",
  "Your mother",
];
// How far the head, the soles and the middle line may move at a change of face, in scene units.
// One unit is about 0.6 pixels on a laptop.
const MAX_FACE_JUMP = 2;

let server;
let browser;
let origin;

before(async () => {
  await sequelize.sync();
  const track = { trackLabel: "5 people", peopleOnTrack: 5 };
  await createDilemma("First?", track, track);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: "chrome" });
});

after(async () => {
  await browser?.close();
  server?.close();
  await sequelize.close();
});

// A new player on the dilemma, with the same dolls on both tracks.
async function openPlayPage({ device = LAPTOP, label = "5 people", people = 5, ...options } = {}) {
  await Option.update({ trackLabel: label, peopleOnTrack: people }, { where: {} });
  const context = await browser.newContext({ ...device, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.dollPictures = new Set();
  page.on("request", (request) => {
    const picture = request.url().match(/\/([a-z]+(-\d)?-(calm|worried|crying|dead))-[^/]*\.webp/);
    if (picture) {
      page.dollPictures.add(picture[1]);
    }
  });
  await page.goto(`${origin}/play`);
  await page.getByRole("button", { name: ANSWERS.top }).waitFor();
  return page;
}

// The face that every doll on each track shows now, or every face, if they differ or if a doll
// shows more than one.
function getFaces(page) {
  return page.evaluate(() => {
    const getFace = (side) => {
      const dolls = document.querySelectorAll(
        `.scene-round .scene-dolls[data-side="${side}"] g.scene-doll`,
      );
      const shown = [...dolls].map((doll) =>
        [...doll.querySelectorAll("image")]
          .filter((image) => getComputedStyle(image).opacity > 0.01)
          .map((image) => image.href.baseVal.match(/-(calm|worried|crying)/)[1])
          .join(" and "),
      );
      return [...new Set(shown)].join(", ");
    };
    return { top: getFace("top"), bottom: getFace("bottom") };
  });
}

async function waitForFrame(page) {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

const CALM = { top: "calm", bottom: "calm" };

for (const reducedMotion of ["no-preference", "reduce"]) {
  for (const side of ["top", "bottom"]) {
    test(`the mouse on the ${side} answer, motion: ${reducedMotion}`, async () => {
      const page = await openPlayPage({ reducedMotion });
      assert.deepEqual(await getFaces(page), CALM);
      const textBefore = await page.locator("main").ariaSnapshot();

      await page.getByRole("button", { name: ANSWERS[side] }).hover();
      await waitForFrame(page);
      assert.deepEqual(await getFaces(page), { ...CALM, [side]: "worried" });
      // Nothing new for a screen reader.
      assert.equal(await page.locator("main").ariaSnapshot(), textBefore);

      await page.mouse.move(5, 5);
      await waitForFrame(page);
      assert.deepEqual(await getFaces(page), CALM);
      await page.context().close();
    });
  }
}

test("the keyboard focus on each answer", async () => {
  const page = await openPlayPage();
  const isFocused = (side) =>
    page
      .getByRole("button", { name: ANSWERS[side] })
      .evaluate((card) => card === document.activeElement);
  while (!(await isFocused("top"))) {
    await page.keyboard.press("Tab");
  }
  await waitForFrame(page);
  assert.deepEqual(await getFaces(page), { top: "worried", bottom: "calm" });
  await page.keyboard.press("Tab");
  assert.ok(await isFocused("bottom"));
  await waitForFrame(page);
  assert.deepEqual(await getFaces(page), { top: "calm", bottom: "worried" });
  await page.keyboard.press("Tab");
  await waitForFrame(page);
  assert.deepEqual(await getFaces(page), CALM);
  await page.context().close();
});

// Puts a finger down on an answer. Returns a function that sends the next touch events.
async function touchAnswer(page, side) {
  const devTools = await page.context().newCDPSession(page);
  const box = await page.getByRole("button", { name: ANSWERS[side] }).boundingBox();
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const send = (type, touchPoints) =>
    devTools.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [finger]);
  await waitForFrame(page);
  return { finger, send };
}

test("a finger that goes down on an answer, and then scrolls", async () => {
  const page = await openPlayPage({ device: SMALL_PHONE });
  const { finger, send } = await touchAnswer(page, "bottom");
  assert.deepEqual(await getFaces(page), { top: "calm", bottom: "worried" });
  for (let moved = 15; moved <= 90; moved += 15) {
    await send("touchMove", [{ x: finger.x, y: finger.y - moved }]);
  }
  await waitForFrame(page);
  assert.deepEqual(await getFaces(page), CALM);
  await send("touchEnd", []);
  await waitForFrame(page);
  assert.deepEqual(await getFaces(page), CALM);
  assert.equal(await page.getByText("Your pick").count(), 0);
  await page.context().close();
});

test("a tap: the dolls stay worried from the finger to the drive", async () => {
  const page = await openPlayPage({ device: PHONE });
  const { send } = await touchAnswer(page, "bottom");
  await page.evaluate(() => {
    window.seenFaces = new Set();
    const group = document.querySelector('.scene-round .scene-dolls[data-side="bottom"]');
    (function look() {
      window.seenFaces.add(group.dataset.face);
      requestAnimationFrame(look);
    })();
  });
  await send("touchEnd", []);
  await page.getByText("Your pick").waitFor();
  await waitForFrame(page);
  assert.deepEqual(await page.evaluate(() => [...window.seenFaces]), ["worried"]);
  await page.context().close();
});

for (const side of ["top", "bottom"]) {
  test(`after a vote for the ${side} track, the others cry from the first hit`, async () => {
    const page = await openPlayPage();
    await page.getByRole("button", { name: ANSWERS[side] }).click();
    await page.waitForFunction(() =>
      document.getAnimations().some((a) => a.effect.target.matches(".scene-tram-move")),
    );
    // Stops the drive, and finds when the first doll flies off.
    const firstHitMs = await page.evaluate((side) => {
      const stage = document.querySelector(".scene-stage");
      window.drive = document
        .getAnimations()
        .filter((a) => !(a instanceof CSSAnimation) && stage.contains(a.effect.target));
      window.drive.forEach((animation) => animation.pause());
      const flights = window.drive.filter(
        ({ effect }) =>
          effect.target.matches(`.scene-doll-knock[data-side="${side}"]`) &&
          effect.getKeyframes().some((keyframe) => keyframe.transform),
      );
      return Math.min(...flights.map(({ effect }) => effect.getTiming().delay));
    }, side);
    const getFacesAt = async (ms) => {
      await page.evaluate((ms) => window.drive.forEach((a) => (a.currentTime = ms)), ms);
      return getFaces(page);
    };
    const standing = OTHER_SIDE[side];
    assert.deepEqual(await getFacesAt(firstHitMs - 10), { [side]: "worried", [standing]: "calm" });
    assert.deepEqual(await getFacesAt(firstHitMs + 10), {
      [side]: "worried",
      [standing]: "crying",
    });
    await page.context().close();
  });
}

// Where the paint of each face of every doll is, in scene units: the top of the head, the soles and
// the middle line, which runs through the middle of the head. Runs in the page.
function measureFaces() {
  return [...document.querySelectorAll(".scene-round g.scene-doll")].map((doll) =>
    [...doll.querySelectorAll("image")].map((image) => {
      const [width, height] = ["width", "height"].map((name) => Number(image.getAttribute(name)));
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      const context = canvas.getContext("2d");
      context.scale(scale, scale);
      context.drawImage(image, 0, 0, width, height);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      const hasPaint = (x, y) => data[(y * canvas.width + x) * 4 + 3] > 128;
      const rows = Array.from({ length: canvas.height }, (_, y) => y);
      const columns = Array.from({ length: canvas.width }, (_, x) => x);
      const bodyRows = rows.filter((y) => columns.some((x) => hasPaint(x, y)));
      const headRows = bodyRows.slice(0, Math.round(bodyRows.length * 0.25));
      const headColumns = columns.filter((x) => headRows.some((y) => hasPaint(x, y)));
      return {
        picture: image.href.baseVal.match(/([a-z]+(-\d)?-(calm|worried|crying))/)[1],
        top: bodyRows[0] / scale,
        soles: bodyRows.at(-1) / scale,
        middle: (headColumns[0] + headColumns.at(-1)) / 2 / scale,
        place: image.getAttribute("x") + " " + image.getAttribute("y"),
      };
    }),
  );
}

test("no doll jumps when its face changes", async () => {
  const problems = [];
  const measured = new Set();
  const casts = [["5 people", 5], ...ROLE_LABELS.map((label) => [label, 1])];
  for (const [label, people] of casts) {
    const page = await openPlayPage({ label, people });
    for (const faces of await page.evaluate(measureFaces)) {
      assert.equal(faces.length, 3);
      measured.add(faces[0].picture.replace("-calm", ""));
      for (const face of faces) {
        for (const part of ["top", "soles", "middle"]) {
          const jump = Math.abs(face[part] - faces[0][part]);
          if (jump > MAX_FACE_JUMP) {
            problems.push(`${face.picture}: its ${part} moves ${jump.toFixed(1)} units`);
          }
        }
        assert.equal(face.place, faces[0].place);
      }
    }
    await page.context().close();
  }
  assert.equal(measured.size, 18);
  assert.deepEqual(problems, []);
});

test("a dilemma loads only the pictures of its own dolls", async () => {
  const page = await openPlayPage({ label: "5 bank robbers", people: 5 });
  await page.waitForLoadState("networkidle");
  assert.deepEqual([...page.dollPictures].sort(), [
    "robber-calm",
    "robber-crying",
    "robber-dead",
    "robber-worried",
  ]);
  await page.context().close();
});
