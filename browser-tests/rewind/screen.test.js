// What the screen really shows during a rewind. The browser moves the tram outside of the page's own code, so the
// styles can be right while the picture stands still.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PASSENGERS, YOU } from "../../scripts/start-game.js";
import { PHONE, WIDE_LAPTOP } from "../helpers/screens.js";
import { getRewind, openQuestion, page, vote, waitForQuestion } from "./player.js";

// The place in a phone's window where the tram lands after a derail, with no doll in it.
const LANDING = { x: 180, y: 450, width: 120, height: 90 };
const LONGEST_STILL_MS = 400;
// The trolley fills 40% of the area, and its last corner on the way out still more than this.
const EMPTY_SHARE = 0.001;
// His doll lies still for the first moments of the way back.
const STILL_LYING_MS = 100;

// Every picture that the browser shows while run() runs, as { data, ms }.
async function filmScreen(run) {
  const session = await page.context().newCDPSession(page);
  const frames = [];
  session.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    frames.push({ data, ms: metadata.timestamp * 1000 });
    session.send("Page.screencastFrameAck", { sessionId });
  });
  await session.send("Page.startScreencast", { format: "jpeg", quality: 100 });
  await run();
  await session.send("Page.stopScreencast");
  return frames;
}

// What the film shows of one area of the window: a handle on its pixels in each picture, and a function that compares two
// of them. getChange: the share of their values that differ.
async function readArea({ frames, area, windowWidth }) {
  const canvas = new OffscreenCanvas(area.width, area.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const pictures = [];
  for (const { data } of frames) {
    const bytes = Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0));
    const picture = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
    const scale = picture.width / windowWidth;
    const { x, y, width, height } = area;
    const from = [x, y, width, height].map((length) => length * scale);
    context.drawImage(picture, ...from, 0, 0, width, height);
    pictures.push(context.getImageData(0, 0, width, height).data);
  }
  const isNear = (value, other) => Math.abs(value - other) < 24;
  const isSame = (one, other) => one.every((value, at) => isNear(value, other[at]));
  const getChange = (one, other) =>
    one.filter((value, at) => !isNear(value, other[at])).length / one.length;
  return { pictures, isSame, getChange };
}

// The longest time that the area shows the same picture while something is in it. At the end it is empty. Without a
// graphics card, Chrome draws a few points of the grass in another way once everything rests, so an empty area can
// differ from the end in some points, up to emptyShare of them. times: when the browser showed each picture.
function getLongestStill([{ pictures, isSame, getChange }, times, emptyShare]) {
  let longest = 0;
  let start = 0;
  for (let index = 1; index < pictures.length; index++) {
    if (!isSame(pictures[index], pictures[start])) {
      start = index;
    } else if (getChange(pictures[index], pictures.at(-1)) > emptyShare) {
      longest = Math.max(longest, times[index] - times[start]);
    }
  }
  return longest;
}

test("after a derail, the trolley never stands still on its way back", async () => {
  await openQuestion({ viewport: PHONE, bottom: PASSENGERS });
  await vote("bottom");
  const frames = await filmScreen(async () => {
    await getRewind().click();
    await waitForQuestion();
    await page.waitForTimeout(200);
  });
  assert.ok(frames.length > 20, `only ${frames.length} pictures`);
  const area = { frames, area: LANDING, windowWidth: PHONE.width };
  const film = await page.evaluateHandle(readArea, area);
  const times = frames.map(({ ms }) => ms);
  const still = await page.evaluate(getLongestStill, [film, times, EMPTY_SHARE]);
  assert.ok(still < LONGEST_STILL_MS, `it stands still for ${Math.round(still)} ms`);
});

for (const viewport of [WIDE_LAPTOP, PHONE]) {
  test(`the player who was hit does not stand on the track while his doll still lies there, on ${viewport.width} x ${viewport.height}`, async () => {
    await openQuestion({ viewport, bottom: YOU });
    await vote("bottom");
    // The trolley and the view come to rest.
    await page.waitForTimeout(1000);
    let clickMs;
    let area;
    const frames = await filmScreen(async () => {
      await page.waitForTimeout(100);
      clickMs = Date.now();
      await getRewind().click();
      // The middle of his picture: his face and his shirt.
      area = await page.evaluate(() => {
        const player = document.querySelector(".scene-round .scene-player-frame");
        const { x, y, width, height } = player.getBoundingClientRect();
        const [left, top] = [x + width / 4, y + height / 5].map(Math.round);
        return { x: left, y: top, width: Math.round(width / 4), height: Math.round(height / 2) };
      });
      await waitForQuestion();
    });
    const lying = frames.filter(({ ms }) => ms < clickMs + STILL_LYING_MS);
    const afterClick = lying.filter(({ ms }) => ms > clickMs);
    assert.ok(afterClick.length > 0, "no picture after the click");
    const film = await page.evaluateHandle(readArea, {
      frames: [...lying, frames.at(-1)],
      area,
      windowWidth: viewport.width,
    });
    const changed = await page.evaluate(
      ({ pictures, isSame }) => pictures.map((picture) => !isSame(picture, pictures[0])),
      film,
    );
    assert.ok(changed.pop(), "he does not stand there at the end");
    assert.equal(
      changed.filter(Boolean).length,
      0,
      "he stands there while his doll lies on the grass",
    );
  });
}
