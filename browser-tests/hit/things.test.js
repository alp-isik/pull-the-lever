// The hit of the car and of the bag of money.
import assert from "node:assert/strict";
import { test } from "node:test";
import { voteAndPause } from "../helpers/steps.js";
import {
  areApart,
  blockVotes,
  FRAME_MS,
  isInside,
  MAX_TOUCH_GAP,
  openPlayPage,
  SCREENS,
} from "./round.js";

const THINGS = [
  ["Your ex's car", "car"],
  ["Bag of money", "bag"],
];

// The whole crash of a car or a bag: the frame when the tram touches it, all the places its parts
// fly through, and the end of the drive.
function measureThingHit(page, side) {
  return page.evaluate(
    ([side, frameMs]) => {
      const { scene } = window;
      const item = `.scene-round .scene-item[data-side="${side}"]`;
      const parts = [".scene-thing-whole", ".scene-thing-broken", ".scene-note"];
      const partsSelector = parts.map((part) => `${item} ${part}`).join(", ");
      const moving = [
        ...document.querySelectorAll(`${item} .scene-thing-move, ${item} .scene-note`),
      ];
      const times = moving.map(scene.getMoveTimes);
      const start = Math.min(...times.map((time) => time.start));
      const end = Math.max(...times.map((time) => time.end));
      scene.showTime(start);
      const touchGap = scene.getTouchGap(side, 0, start);
      const places = [];
      for (let ms = start; ms <= end; ms += frameMs) {
        scene.showTime(ms);
        places.push(...scene.getShownBoxes(partsSelector));
      }
      scene.showTime(60_000);
      const others = [
        ...scene.getDolls(side === "top" ? "bottom" : "top").map(({ box }) => box),
        ...scene.getShownBoxes(".scene-round .scene-lever-arm image"),
        scene.getBox(scene.getShownTram()),
      ];
      return {
        touchGap,
        places,
        wholeCount: scene.getShownBoxes(`${item} .scene-thing-whole`).length,
        broken: scene.getShownBoxes(`${item} .scene-thing-broken`),
        notes: scene.getShownBoxes(`${item} .scene-note`),
        others,
        windowSize: scene.getWindowSize(),
        trackRows: scene.getTrackRows(side),
      };
    },
    [side, FRAME_MS],
  );
}

for (const [label, thing] of THINGS) {
  for (const side of ["top", "bottom"]) {
    test(`the ${thing} on the ${side} track breaks at the touch and lies on the grass`, async () => {
      for (const screen of SCREENS) {
        const page = await openPlayPage({ side, label, people: 1, screen });
        await blockVotes(page);
        await voteAndPause(page, side);
        const hit = await measureThingHit(page, side);
        await page.context().close();

        const size = `${screen.width} x ${screen.height}`;
        assert.ok(Math.abs(hit.touchGap) <= MAX_TOUCH_GAP, `${size}: gap ${hit.touchGap}`);
        const outside = hit.places.filter((box) => !isInside(box, hit.windowSize, screen));
        assert.deepEqual(outside, [], `${size}: outside the scene`);
        assert.equal(hit.wholeCount, 0);
        assert.equal(hit.broken.length, 1);
        assert.equal(hit.notes.length, thing === "bag" ? 6 : 0);
        for (const box of [...hit.broken, ...hit.notes]) {
          // Behind the main track, or in front of the lower one.
          const { top, bottom } = hit.trackRows;
          const isBeside = side === "top" ? (box.top + box.bottom) / 2 < top : box.bottom > bottom;
          assert.ok(isBeside, `${size}: it lies on the track`);
          const isFree = hit.others.every((other) => areApart(box, other));
          assert.ok(isFree, `${size}: it lies on a doll, the player or the tram`);
        }
      }
    });
  }
}

test("a thing on a track is alone, also when the dilemma says 5", async () => {
  const page = await openPlayPage({ side: "bottom", label: "Bag of money", people: 5 });
  assert.equal(await page.locator('.scene-round .scene-item[data-side="bottom"]').count(), 1);
  await page.context().close();
});
