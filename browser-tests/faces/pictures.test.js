// The pictures of the dolls: no doll jumps when its face changes, children and animals get no blood, and a dilemma
// loads only the pictures of its own dolls and tram, in their order. An early point or vote waits for them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ANSWERS, FIVE_PEOPLE, waitForPictures } from "../../scripts/start-game.js";
import { waitForDrive } from "../helpers/steps.js";
import {
  CALM,
  getFaces,
  openPlayPage,
  recordPictures,
  startPlayPage,
  waitForFaces,
} from "./dolls.js";

// 24 roles, and the plain dolls of "5 people": 1 to 5 on the top track, 2 to 6 on the bottom one.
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
  "1 baby",
  "1 teenager",
  "1 teacher",
  "1 nurse",
  "1 firefighter",
  "1 homeless man",
  "1 rich CEO",
  "Your boss",
  "Your grandma",
  "Your dad",
  "Your dog",
  "1 who begs",
];
// How far the head, the soles and the middle line may move at a change of face, in scene units.
// One unit is about 0.6 pixels on a laptop.
const MAX_FACE_JUMP = 2;
// The pictures of a tied doll before the tram hits it, and of an untied one, which also has the steps of its
// hands.
const PICTURE_COUNTS = { tied: 4, untied: 6 };

test("children and animals get no blood", async () => {
  const bloodless = ["1 child", "1 baby", "Your dog"];
  for (const label of [...bloodless, "1 person", "A pregnant woman"]) {
    const track = { label, people: 1 };
    const page = await openPlayPage({ top: track, bottom: track });
    const bloodCount = await page.locator(".scene-round .scene-blood").count();
    assert.equal(bloodCount, bloodless.includes(label) ? 0 : 2, label);
    await page.context().close();
  }
});

// Where the paint of each face of every doll is, in scene units: the top of the head, the soles and
// the middle line, which runs through the middle of the head. Runs in the page.
function measureFaces() {
  const view = '.scene-tram-view[data-view="0"]';
  const places = [".scene-item", ".scene-hands-up", view].map((place) => `.scene-round ${place}`);
  return places
    .flatMap((place) => [...document.querySelectorAll(`${place} .scene-doll-pictures`)])
    .map((doll) =>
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
          picture: image.href.baseVal.match(/\/dolls\/([^/]+\/[^/]+\/[a-z]+)/)[1],
          top: bodyRows[0] / scale,
          soles: bodyRows.at(-1) / scale,
          middle: (headColumns[0] + headColumns.at(-1)) / 2 / scale,
          place: image.getAttribute("x") + " " + image.getAttribute("y"),
        };
      }),
    );
}

// The pictures for after a hit load when the player points at an answer.
async function loadAllPictures(page) {
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await page.waitForFunction(() => !document.querySelector(".scene-stage image:not([href])"));
  await waitForPictures(page);
}

test("no doll jumps when its face changes", async () => {
  const problems = [];
  const measured = new Set();
  const casts = [
    FIVE_PEOPLE,
    { label: "3 influencers", people: 3 },
    { label: "5 passengers", people: 5 },
    ...ROLE_LABELS.map((label) => ({ label, people: 1 })),
  ];
  for (const cast of casts) {
    const page = await openPlayPage({ top: cast, bottom: cast });
    await loadAllPictures(page);
    for (const faces of await page.evaluate(measureFaces)) {
      const name = faces[0].picture.replace("/calm", "");
      assert.equal(faces.length, PICTURE_COUNTS[name.split("/")[0]], name);
      measured.add(name);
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
  // 33 tied dolls, and the untied ones: the player and 5 passengers.
  assert.equal(measured.size, 39);
  assert.deepEqual(problems, []);
});

// Holds back the pictures whose address matches. Returns a function that lets them go: "continue", or
// "abort", as when the line breaks.
async function holdPictures(page, address) {
  const held = [];
  let end = null;
  await page.route(address, (route) => (end ? route[end]() : held.push(route)));
  return async (way) => {
    end = way;
    await Promise.all(held.map((route) => route[way]()));
  };
}

// Every picture of the first dilemma that nobody sees before the vote.
const HIDDEN_PICTURES =
  /\/(dolls\/.+\/(?!calm)|effects\/|player\/(?!lever)|tram\/.+\/(?!view-0))[^/]*\.webp/;

test("the hidden pictures load after the ones that show, and all when the player points", async () => {
  for (const isPointing of [false, true]) {
    let letGo;
    const page = await startPlayPage({
      prepare: async (page) => {
        letGo = await holdPictures(page, /\/tracks\/turnout/);
      },
    });
    const getHidden = () => page.pictures.filter((name) => HIDDEN_PICTURES.test(`/${name}`));
    await page.waitForTimeout(500);
    assert.deepEqual(getHidden(), []);
    if (isPointing) {
      await page.getByRole("button", { name: ANSWERS.top }).hover();
    } else {
      await letGo("continue");
    }
    await page.waitForTimeout(500);
    // Every picture that can show before a hit is asked for now. The ones for after a hit wait until the
    // player points at an answer.
    const notAsked = await page.evaluate((asked) => {
      const isAsked = ({ href }) => asked.includes(href.baseVal.split("/scene/")[1]);
      return [...document.querySelectorAll(".scene-stage image")]
        .filter((image) => !isAsked(image))
        .map(
          ({ dataset, classList, parentElement }) =>
            dataset.face ?? classList[1] ?? parentElement.classList[0],
        );
    }, page.pictures);
    const afterHit = isPointing ? [] : ["crying", "scene-blood", "scene-dead", "scene-lever-green"];
    assert.deepEqual([...new Set(notAsked)].sort(), afterHit);
    assert.ok(getHidden().length > 0);
    await page.context().close();
  }
});

// Notes in every frame if the calm dolls, the lever and the tram stand there as before the vote.
async function watchScene(page) {
  await page.evaluate(() => {
    const stage = document.querySelector(".scene-stage");
    const shown = '.scene-round [data-face="calm"].scene-picture';
    window.changes = 0;
    (function look() {
      const isCalm = [...stage.querySelectorAll(shown)].every(
        (image) => getComputedStyle(image).opacity === "1",
      );
      const isLeverLeft = getComputedStyle(
        stage.querySelector(".scene-lever-arm"),
      ).transform.startsWith("matrix(1, 0,");
      const isWaiting = !document
        .getAnimations()
        .some(({ effect }) => effect.target.matches(".scene-tram-move"));
      window.changes += isCalm && isLeverLeft && isWaiting ? 0 : 1;
      requestAnimationFrame(look);
    })();
  });
}

// The dolls keep their calm picture and the tram waits, until the pictures come ("continue"), fail
// ("abort") or do not answer in time ("no answer").
for (const way of ["continue", "abort", "no answer"]) {
  test(`a point and a vote before the hidden pictures are there, then: ${way}`, async () => {
    let letGo;
    const page = await startPlayPage({
      prepare: async (page) => {
        letGo = await holdPictures(page, HIDDEN_PICTURES);
      },
    });
    await watchScene(page);
    await page.getByRole("button", { name: ANSWERS.top }).hover();
    await page.waitForTimeout(500);
    assert.deepEqual(await getFaces(page), CALM);
    await page.getByRole("button", { name: ANSWERS.top }).click();
    await page.getByText("Your pick").waitFor();
    // Longer than a drive needs to its first hit: the result waits with the tram.
    await page.waitForTimeout(3000);
    assert.equal(await page.evaluate(() => window.changes), 0);
    const next = page.getByRole("button", { name: /Next dilemma|See your/ });
    assert.equal(await next.count(), 0);

    if (way !== "no answer") {
      await letGo(way);
    }
    // Longer than PICTURES_LIMIT_MS in sprites.js.
    await page.waitForFunction(() => window.changes > 0, undefined, { timeout: 15000 });
    await waitForFaces(page);
    assert.equal((await getFaces(page)).top, "watching");
    await next.waitFor();
    await page.context().close();
  });
}

test("after an early vote, the people stay in fear until the pictures of the hit are there", async () => {
  let letGo;
  const page = await startPlayPage({
    prepare: async (page) => {
      letGo = await holdPictures(page, /\/(dolls\/.+\/(crying|dead)|effects\/)[^/]*\.webp/);
    },
  });
  await waitForPictures(page);
  await page.getByRole("button", { name: ANSWERS.top }).hover();
  await waitForFaces(page);
  await recordPictures(page, "top");
  await page.getByRole("button", { name: ANSWERS.top }).click();
  // Longer than a face takes to change.
  await page.waitForTimeout(1000);
  const seen = await page.evaluate(() => window.seenPictures);
  assert.deepEqual(seen, [Array(5).fill("scared")]);

  await letGo("continue");
  await waitForDrive(page);
  await waitForFaces(page);
  assert.equal((await getFaces(page)).top, "watching");
  await page.context().close();
});

test("a dilemma loads only the pictures of its own dolls, and its own tram", async () => {
  const robbers = { label: "5 bank robbers", people: 5 };
  const page = await openPlayPage({ top: robbers, bottom: robbers });
  await page.waitForLoadState("networkidle");
  const beforeHit = ["calm", "scared", "watching"];
  const getNames = (pictures) => pictures.map((picture) => `tied/robber/${picture}`).sort();
  assert.deepEqual([...page.dollPictures].sort(), getNames(beforeHit));
  await loadAllPictures(page);
  // The player is only in the question with "You" on the track. Everywhere else the lever stands alone.
  const levers = page.pictures.flatMap(
    (name) => name.match(/^(player\/.+|turnout-lever\/(box-green|box|arm))/)?.[0] ?? [],
  );
  assert.deepEqual(
    new Set(levers),
    new Set(["turnout-lever/box", "turnout-lever/box-green", "turnout-lever/arm"]),
  );
  assert.deepEqual([...page.dollPictures].sort(), getNames([...beforeHit, "crying", "dead"]));
  const things = page.pictures.filter((name) => /^(things|tram\/[a-z]+\/wreck)/.test(name));
  assert.deepEqual(things, []);
  const trams = page.pictures.map((name) => name.match(/^tram\/([a-z]+)\//)?.[1]);
  assert.equal(new Set(trams.filter((city) => city !== undefined)).size, 1);
  await page.context().close();
});
