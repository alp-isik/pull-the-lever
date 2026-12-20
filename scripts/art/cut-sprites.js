// Makes the scene images for the Play page from the painted sheets in art-source/raw/ (not in git):
// cuts each green-screen sheet into sprites, puts the standing pictures of each doll (calm, the
// steps of its hands, worried and crying) on the same spot at one size, makes its dead picture just as
// long, cuts the far hills off each panorama tile and keys out their plain sky, makes the repeated
// felt grass of the ground, makes the night version of both by turning the light off, cuts the track
// parts (a straight piece, the turnout and the buffer stop), gives the tram the colors of each city,
// and saves everything as WebP in client/src/assets/scene/, in a folder for each kind of picture,
// with the sprite sizes in sizes.json.
// The pixel work runs in Google Chrome (canvas), so no image library is needed.
// Run: node scripts/art/cut-sprites.js
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import * as prettier from "prettier";
import {
  HORIZON,
  STEP,
  TRACK_PIECE_WIDTH,
  TURNOUT,
} from "../../client/src/components/scene/geometry.js";
import {
  CAR_PAINTS,
  CLOUD_PAINTS,
  LAND_PAINTS,
  LEVER_COLORS,
  NIGHT_LAND,
  SKIN_PAINTS,
  TRAM_PAINTS,
} from "./palette.js";
import { helpers, readSheet } from "./sheet-tools.js";

const OUT_FOLDER = "client/src/assets/scene";

// Image pixels per scene unit. A scene unit is one pixel of a painted panorama tile (2172 x 724).
// The scene on a laptop shows up to about 0.45 CSS px per unit, so 0.9 is 2x for sharp screens.
const PX_PER_UNIT = 0.9;

const BACKDROP_QUALITY = 0.78;
const SPRITE_QUALITY = 0.85;
// For the dolls and the player: a question loads up to 10 dolls with 7 pictures each. This looks the
// same as SPRITE_QUALITY, also on a phone screen at 3x density, and is almost a quarter smaller.
const DOLL_QUALITY = 0.65;

// The edge of a sprite is its outline on one side: one x for each band of this many rows. With the
// edges, the drive finds when the tram touches a doll or a thing (tram-pose.js).
const EDGE_BAND = 5;

// Each job: sheets that share one cut layout (the same sprites in the same places), the sprite
// names in reading order (row by row, left to right) for each sheet (null: not used), and how many
// scene units one sheet pixel is.
// alignBase: the sprites share one box, lined up on their bases, so they can swap in place.
// despillAll: the sprite has no real green, so take green out of every pixel, not only the edges.
// lampBox: a box in sprite pixels that the 2 sprites swap, before both are mirrored.
// margin: how many sheet pixels a sprite gets around its paint, when it is not 6.
// paints: the paints of palette.js that the sheet gets.
// levers: where each lever is on the sheet, and leverSize: how big it is (repaintLever in
// paint-tools.js).
// quality: the WebP quality, when it is not SPRITE_QUALITY.
// middles: for the things that the tram hits, the sheet x of the middle of each thing (null: the
// middle of its box), so a whole thing and its wreck line up although loose parts lie next to it.
// The sprite then gets a middleX, and the edge of its left side (EDGE_BAND).
// edgeSide: the side whose edge each sprite gets, such as the front of the tram.
const PLAYER_LEVER_SIZE = {
  armWidth: 27,
  hub: 15,
  frame: { left: -92, right: 145, top: -88, bottom: 32 },
};

// The views of the tram. On the tracks it is clearly higher than a doll next to it.
const TRAM_VIEWS_JOB = {
  sheets: ["round12/tram-two-way"],
  unitsPerPixel: 0.86,
  margin: 3,
  despillAll: true,
  edgeSide: "right",
};
// The wreck of the tram. Its standing wagon is as high as a wagon of the driving tram.
const WRECK_JOB = {
  sheets: ["round12/wreck-final"],
  unitsPerPixel: 0.3527,
  despillAll: true,
};

// The 4 views and the wreck of the tram of one city. Every city has the same sheets in its own paint.
function getTramJobs(city) {
  const folder = `tram/${city}`;
  const paints = TRAM_PAINTS[city];
  return [
    {
      ...TRAM_VIEWS_JOB,
      names: [[`${folder}/view-0`, `${folder}/view-15`, `${folder}/view-30`, `${folder}/view-45`]],
      paints,
    },
    { ...WRECK_JOB, names: [[`${folder}/wreck`]], paints },
  ];
}

const JOBS = [
  ...Object.keys(TRAM_PAINTS).flatMap(getTramJobs),
  {
    // The dust of a crash.
    sheets: ["round7/wreck"],
    names: [[null, "effects/dust", null]],
    unitsPerPixel: 0.36,
    despillAll: true,
  },
  {
    // The player at the railway lever: the arms down, two steps of the arm to the lever, and the
    // pull from fully left to fully over (the signal turns green).
    sheets: ["round11/player-reach"],
    names: [
      [
        "player/rest",
        "player/reach-1",
        "player/reach-2",
        "player/pull-1",
        "player/pull-2",
        "player/pull-3",
        "player/pull-4",
      ],
    ],
    unitsPerPixel: 0.34,
    alignBase: true,
    quality: DOLL_QUALITY,
    paints: SKIN_PAINTS,
    levers: [
      { pivot: [327, 527], grip: [407, 370], top: [420, 345] },
      { pivot: [839, 527], grip: [919, 370], top: [932, 345] },
      { pivot: [1351, 527], grip: [1431, 370], top: [1444, 345] },
      { pivot: [1863, 527], grip: [1926, 403], top: [1962, 336] },
      { pivot: [2374, 527], grip: [2389, 399], top: [2402, 324] },
      { pivot: [2886, 527], grip: [2852, 408], top: [2833, 330] },
      { pivot: [3399, 527], grip: [3339, 428], top: [3296, 358] },
    ],
    leverSize: PLAYER_LEVER_SIZE,
  },
  {
    // The railway lever alone, for the icons on the answer cards (and the app icon). The sheet has
    // the signal light on the left, the player frames have it on the right, far from the player. So
    // the two sprites swap their lamps (lampBox), then both are mirrored. The sheet's first lever
    // (handle right, red lamp) takes the green lamp and becomes "pull" (handle left), the second
    // takes the red lamp and becomes "leave" (handle right).
    sheets: ["round2/lever-railway-new"],
    names: [["lever/pull", "lever/leave"]],
    unitsPerPixel: 0.3,
    alignBase: true,
    // The lamp in sprite pixels, before the mirror. The handle never enters this box.
    lampBox: { x: 8, y: 74, width: 48, height: 45 },
    levers: [
      { pivot: [455, 598], grip: [658, 298], top: [742, 170] },
      { pivot: [1347, 596], grip: [1135, 298], top: [1048, 170] },
    ],
    leverSize: { armWidth: 80, hub: 46, frame: { left: -375, right: 240, top: -230, bottom: 76 } },
  },
  {
    // 3 blood pieces for under the dead dolls. The first row of the sheet is not used.
    sheets: ["round2/dead-dolls-plain-and-blood"],
    names: [
      [
        null,
        null,
        null,
        null,
        null,
        "effects/blood-splash",
        "effects/blood-smear",
        "effects/blood-splat",
      ],
    ],
    unitsPerPixel: 0.45,
  },
  {
    // The lever without the player, for the player on the track: left while the hands are up, and
    // pulled after the hit.
    sheets: ["round9/levers-alone"],
    names: [["player/lever-left", "player/lever-pulled", null]],
    unitsPerPixel: 0.34,
    alignBase: true,
    levers: [
      { pivot: [327, 527], grip: [407, 370], top: [420, 345] },
      { pivot: [1350, 527], grip: [1306, 378], top: [1300, 353] },
    ],
    leverSize: PLAYER_LEVER_SIZE,
  },
  {
    // The things on a track, whole and after the hit, and the loose notes that fly off.
    sheets: ["round7/things"],
    names: [
      [
        "things/car",
        "things/car-wreck",
        "things/bag",
        "things/bag-burst",
        "things/note-1",
        "things/note-2",
        "things/note-3",
      ],
    ],
    unitsPerPixel: 0.33,
    despillAll: true,
    paints: CAR_PAINTS,
    middles: [460, 1327, null, null, null, null, null],
  },
];

// The pictures of a doll. It stands in all but the last: the hands go up from calm to worried (StandingDoll.jsx).
const DOLL_STATES = ["calm", "quarter", "half", "threequarter", "worried", "crying", "dead"];

// The dolls: for each group one sheet for each state, with the same dolls in reading order.
// first: where the group starts on a sheet with more dolls, for each state that does not start at
// the first one. The steps of the hands can be missing.
// unitsPerPixel: how many scene units one pixel of the worried sheet is. The other states get the
// length of the worried doll. The groups differ a little, so the dolls have about the same height.
// ownUnitsPerPixel: for a doll that needs another size than its group.
const DOLL_GROUPS = [
  {
    names: ["doll-1", "doll-2", "doll-3", "doll-4", "doll-5", "doll-6"],
    sheets: groupSheets("round9/plain"),
    unitsPerPixel: 0.267,
  },
  {
    names: ["villain", "worker", "selfie", "child", "pregnant"],
    sheets: groupSheets("round9/roles-1"),
    unitsPerPixel: 0.262,
  },
  {
    names: ["prisoner", "robber", "surgeon", "scientist", "old", "mother"],
    sheets: groupSheets("round9/roles-2"),
    unitsPerPixel: 0.26,
  },
  {
    names: ["homeless", "ceo", "boss", "teenager", "dad"],
    sheets: groupSheets("round9/dolls-a"),
    unitsPerPixel: 0.2575,
  },
  {
    names: ["teacher", "nurse", "firefighter", "grandma", "baby", "beggar"],
    sheets: groupSheets("round9/dolls-b"),
    unitsPerPixel: 0.2735,
    ownUnitsPerPixel: { baby: 0.285 },
  },
  {
    names: ["influencer-1", "influencer-2", "influencer-3"],
    sheets: groupSheets("round11/influencers"),
    unitsPerPixel: 0.244,
  },
  {
    // The player without the lever, as tall as in the player frames.
    names: ["you"],
    sheets: {
      calm: "round8/you",
      quarter: "round9/you-quarter",
      half: "round8/you",
      threequarter: "round9/you-threequarter",
      worried: "round8/you",
      crying: "round8/you",
      dead: "round8/you",
    },
    first: { half: 1, worried: 2, crying: 3, dead: 4 },
    unitsPerPixel: 0.285,
  },
  {
    // The dog has no hands to raise.
    names: ["dog"],
    sheets: { calm: "round7/dog", worried: "round7/dog", crying: "round7/dog", dead: "round7/dog" },
    first: { worried: 1, crying: 2, dead: 3 },
    unitsPerPixel: 0.2575,
  },
];

// The panorama tiles. Only their far hills are used: the scene draws its own ground and tracks. The
// night is the same tile with the light off, and the light stays on in the windows of the houses.
// clouds, windows: boxes around them, in sheet pixels. skyHoles: places where the sky shows through a
// thing, such as the sails of the mill.
const TILES = [
  {
    clouds: [getBox(590, 0, 790, 100), getBox(1595, 0, 1810, 105)],
    windows: [getBox(1255, 130, 1380, 185)],
    skyHoles: [],
  },
  {
    clouds: [getBox(490, 0, 655, 98), getBox(1435, 12, 1610, 121)],
    windows: [getBox(744, 148, 796, 184)],
    skyHoles: [getBox(675, 10, 865, 147), getBox(675, 147, 742, 190), getBox(798, 147, 865, 190)],
  },
  {
    clouds: [getBox(455, 0, 630, 90), getBox(1385, 0, 1570, 90)],
    windows: [getBox(620, 125, 785, 175)],
    skyHoles: [],
  },
];
// The felt grass of the ground: a clean patch of tile 1 (sheet pixels), and its size in scene
// units (index.css: .scene-ground). The patch is cut a little bigger, so its edges can blend
// into each other.
const GROUND = { x: 20, y: 370, width: 543, height: 170, blend: 60 };

// The track sheet: a turnout with straight ends, and a buffer stop on a short end piece. Each part
// is a box in sheet pixels, cut at gaps between sleepers, with the rails' middle line at railsY.
// gravelEnds: from x to x, everything below y goes, so the edge of the gravel runs on in one line.
// The turnout's lower track lies 224.5 sheet pixels below its main track: that is one STEP.
const TRACK_SHEET = "round4/track-and-turnout";
const TRACK_UNITS_PER_PIXEL = STEP / 224.5;
const TRACK_PARTS = [
  // 3 sleepers of the turnout's straight main track, repeated for every straight track.
  { name: "tracks/straight", left: 1013.5, right: 1249.5, top: 435, bottom: 590, railsY: 493 },
  {
    name: "tracks/turnout",
    left: 211.5,
    right: 1091.5,
    top: 435,
    bottom: 815,
    railsY: 493,
    // Its gravel is painted a little deeper than the gravel of the straight piece (577).
    gravelEnds: [
      { from: 211.5, to: 329, y: 577 },
      { from: 690, to: 1091.5, y: 577 + 224.5 },
    ],
  },
  { name: "tracks/buffer-stop", left: 1193, right: 1400, top: 875, bottom: 1050, railsY: 953.75 },
];
// How wide the track and the turnout are in the scene, so their sleepers line up with each
// other and with the tiles (geometry.js). The buffer stop keeps the sheet's shape.
const TRACK_PART_WIDTHS = {
  "tracks/straight": TRACK_PIECE_WIDTH,
  "tracks/turnout": TURNOUT.right - TURNOUT.left,
};

function getBox(left, top, right, bottom) {
  return { left, top, right, bottom };
}

// The sheets of a group that has one for every state.
function groupSheets(group) {
  return Object.fromEntries(DOLL_STATES.map((state) => [state, `${group}-${state}`]));
}

// name: the folder and the file, such as "dolls/robber/calm".
function saveImage(name, base64) {
  const file = path.join(OUT_FOLDER, `${name}.webp`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(base64, "base64"));
}

// Runs in the browser. Keys out the green, finds the rows of sprites as runs of rows with paint
// in them, then the sprites in each row as runs of columns, and returns each sprite as WebP.
async function cutSheets({
  urls,
  unitsPerPixel,
  pxPerUnit,
  margin,
  alignBase,
  despillAll,
  lampBox,
  middles,
  edgeSide,
  edgeBand,
  paints,
  levers,
  leverSize,
  leverColors,
  quality,
  helpers,
}) {
  const { load, resize, toWebp, keyGreen, findBoxes, getEdge, cleanEdges, repaint, repaintLever } =
    new Function(`return (${helpers})()`)();
  const images = await Promise.all(urls.map(load));
  const keyed = images.map((image) => keyGreen(image, despillAll));
  for (const sheet of keyed) {
    if (paints.length > 0 || levers.length > 0) {
      cleanEdges(sheet);
    }
    repaint(sheet, paints);
    levers.forEach((lever) => repaintLever(sheet, lever, leverSize, leverColors));
  }
  const { width, height } = keyed[0];
  // The two sprites swap the pixels in lampBox, then each is mirrored left to right.
  function swapLampsAndMirror(sprites) {
    const { x, y, width: boxWidth, height: boxHeight } = lampBox;
    const contexts = sprites.map((sprite) => sprite.getContext("2d"));
    const lamps = contexts.map((context) => context.getImageData(x, y, boxWidth, boxHeight));
    contexts[0].putImageData(lamps[1], x, y);
    contexts[1].putImageData(lamps[0], x, y);
    sprites.forEach((sprite, index) => {
      const mirrored = new OffscreenCanvas(sprite.width, sprite.height);
      const context = mirrored.getContext("2d");
      context.scale(-1, 1);
      context.drawImage(sprite, -sprite.width, 0);
      sprites[index] = mirrored;
    });
  }
  // A pixel has paint when any sheet has a solid pixel there. Each box gets a margin around it.
  const isSolid = (x, y) => keyed.some((sheet) => sheet.pixels[(y * width + x) * 4 + 3] > 40);
  // paintX0 and paintX1 stay: a lined up box can reach into the next sprite on the sheet.
  const boxes = findBoxes(width, height, isSolid).map(({ x0, x1, y0, y1 }) => ({
    x0: x0 - margin,
    x1: x1 + margin,
    paintX0: x0 - margin,
    paintX1: x1 + margin,
    y0: y0 - margin,
    y1: y1 + margin,
  }));

  if (alignBase) {
    // Line the boxes up on the middle of each sprite's base: its widest row near the bottom.
    for (const box of boxes) {
      let left = width;
      let right = 0;
      for (let y = box.y1 - 60; y < box.y1; y++) {
        for (let x = box.x0; x <= box.x1; x++) {
          if (isSolid(x, y)) {
            left = Math.min(left, x);
            right = Math.max(right, x);
          }
        }
      }
      box.baseMiddle = (left + right) / 2;
    }
    const halfWidth = Math.max(
      ...boxes.map((box) => Math.max(box.baseMiddle - box.x0, box.x1 - box.baseMiddle)),
    );
    const top = Math.min(...boxes.map((box) => box.y0));
    const bottom = Math.max(...boxes.map((box) => box.y1));
    for (const box of boxes) {
      box.x0 = Math.round(box.baseMiddle - halfWidth);
      box.x1 = Math.round(box.baseMiddle + halfWidth);
      box.y0 = top;
      box.y1 = bottom;
    }
  }

  const scale = unitsPerPixel * pxPerUnit;
  const sheets = [];
  for (const sheet of keyed) {
    const smalls = boxes.map((box) => {
      const boxWidth = box.x1 - box.x0;
      const boxHeight = box.y1 - box.y0;
      const paintWidth = box.paintX1 - box.paintX0;
      const cut = new OffscreenCanvas(boxWidth, boxHeight);
      cut
        .getContext("2d")
        .drawImage(
          sheet.canvas,
          box.paintX0,
          box.y0,
          paintWidth,
          boxHeight,
          box.paintX0 - box.x0,
          0,
          paintWidth,
          boxHeight,
        );
      return resize(cut, Math.round(boxWidth * scale), Math.round(boxHeight * scale));
    });
    if (lampBox) {
      swapLampsAndMirror(smalls);
    }
    const sprites = [];
    for (const [index, small] of smalls.entries()) {
      const size = { width: small.width, height: small.height };
      if (middles) {
        const { x0, x1 } = boxes[index];
        const middle = ((middles[index] ?? (x0 + x1) / 2) - x0) * scale;
        size.middleX = Math.round(middle * 10) / 10;
      }
      const side = middles ? "left" : edgeSide;
      if (side) {
        size.edge = getEdge(small, side, edgeBand);
      }
      sprites.push({ base64: await toWebp(small, quality), size });
    }
    sheets.push(sprites);
  }
  return sheets;
}

// Runs in the browser. Cuts the pictures of each doll of a group. A doll has the same length in
// every state, from its top to its soles. The standing ones share one box, with the doll's middle
// line (the middle of its head) in the middle and its soles at the bottom, so they swap in place.
// urls: the sheet of each state. first: where the group starts on it. unitsPerPixel: one for each
// doll.
// Returns for each doll its pictures by state, each as { base64, size }. A size has the width, the
// height, and:
// - edge (worried): the outline of its left side (EDGE_BAND).
// - middleX, middleY (dead): the middle of the lying body, without the blood.
async function cutDolls({
  urls,
  first,
  unitsPerPixel,
  pxPerUnit,
  edgeBand,
  paints,
  quality,
  helpers,
}) {
  const { load, halve, toWebp, keyGreen, findBoxes, getEdge, repaint } = new Function(
    `return (${helpers})()`,
  )();
  // The free edge around each sprite, in image pixels, and how much of a doll's length is
  // surely its head.
  const MARGIN = 2;
  const HEAD_SHARE = 0.3;
  // The light spots on the green clothes have a green lead of up to about 100 (keyGreen).
  const CLOTHES_LEAD = 110;

  // Where the head starts and ends across the doll: in columns for a standing doll, in rows for a
  // lying one.
  function findHead(sheet, box, isLying) {
    const [top, soles] = isLying ? [box.x0, box.x1] : [box.y0, box.y1];
    const headEnd = top + (soles - top) * HEAD_SHARE;
    const isHead = (across) => {
      let count = 0;
      for (let along = top; along < headEnd; along++) {
        const [x, y] = isLying ? [along, across] : [across, along];
        if (sheet.pixels[(y * sheet.width + x) * 4 + 3] > 128) count++;
      }
      // Less than this can also be a hand.
      return count >= (headEnd - top) * 0.25;
    };
    let [first, last] = isLying ? [box.y0, box.y1] : [box.x0, box.x1];
    while (!isHead(first)) first++;
    while (!isHead(last)) last--;
    return { first, last };
  }

  // Draws a doll at this scale, with the top left corner of its box at (left, top).
  function draw(sheet, box, scale, width, height, left, top) {
    // A few pixels more, for the soft edge.
    const edge = 4;
    const cut = new OffscreenCanvas(box.x1 - box.x0 + 2 * edge, box.y1 - box.y0 + 2 * edge);
    cut.getContext("2d").drawImage(sheet.canvas, edge - box.x0, edge - box.y0);
    const result = new OffscreenCanvas(width, height);
    const context = result.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(
      halve(cut, cut.width * scale),
      left - edge * scale,
      top - edge * scale,
      cut.width * scale,
      cut.height * scale,
    );
    return result;
  }

  const count = unitsPerPixel.length;
  const sheets = {};
  for (const [state, url] of Object.entries(urls)) {
    const sheet = keyGreen(await load(url), false, CLOTHES_LEAD);
    repaint(sheet, paints);
    const isSolid = (x, y) => sheet.pixels[(y * sheet.width + x) * 4 + 3] > 40;
    const start = first[state] ?? 0;
    const boxes = findBoxes(sheet.width, sheet.height, isSolid).slice(start, start + count);
    if (boxes.length !== count) {
      throw new Error(`${state}: found ${boxes.length} dolls, expected ${count}.`);
    }
    sheets[state] = { sheet, boxes };
  }

  // The standing doll at index on the sheet of a state. middle: its middle line on the sheet.
  function findStandingDoll(state, index) {
    const { sheet, boxes } = sheets[state];
    const box = boxes[index];
    const head = findHead(sheet, box, false);
    const headWidth = head.last - head.first;
    return {
      sheet,
      box,
      length: box.y1 - box.y0,
      headWidth,
      middle: head.first + headWidth / 2,
    };
  }

  // The standing pictures of a doll by state. finalLength: how long the doll is in image pixels.
  function makeStanding(index, finalLength) {
    const placed = Object.keys(sheets)
      .filter((state) => state !== "dead")
      .map((state) => {
        const doll = findStandingDoll(state, index);
        const scale = finalLength / doll.length;
        const reachLeft = (doll.middle - doll.box.x0) * scale;
        const reachRight = (doll.box.x1 - doll.middle) * scale;
        return { ...doll, state, scale, reachLeft, reachRight };
      });
    // The furthest any picture of the doll reaches from its middle line.
    const reaches = placed.flatMap(({ reachLeft, reachRight }) => [reachLeft, reachRight]);
    const halfWidth = Math.ceil(Math.max(...reaches)) + MARGIN;
    const width = 2 * halfWidth;
    const height = Math.ceil(finalLength) + 2 * MARGIN;
    const top = height - MARGIN - finalLength;
    const pictures = placed.map(({ state, sheet, box, scale, reachLeft }) => {
      const canvas = draw(sheet, box, scale, width, height, halfWidth - reachLeft, top);
      const more = state === "worried" ? { edge: getEdge(canvas, "left", edgeBand) } : {};
      return [state, { canvas, size: { width, height, ...more } }];
    });
    return Object.fromEntries(pictures);
  }

  function makeDead(index, worried, finalLength) {
    const { sheet, boxes } = sheets.dead;
    const box = boxes[index];
    const length = box.x1 - box.x0;
    const scale = finalLength / length;
    const head = findHead(sheet, box, true);
    // The blood hides where the lying head ends, so it is as wide as the standing one.
    const middle = head.first + (worried.headWidth * length) / worried.length / 2;
    const width = Math.ceil(finalLength) + 2 * MARGIN;
    const height = Math.ceil((box.y1 - box.y0) * scale) + 2 * MARGIN;
    return {
      canvas: draw(sheet, box, scale, width, height, MARGIN, MARGIN),
      size: {
        width,
        height,
        middleX: round(MARGIN + finalLength / 2),
        middleY: round(MARGIN + (middle - box.y0) * scale),
      },
    };
  }

  const round = (value) => Math.round(value * 10) / 10;
  const results = [];
  for (let index = 0; index < count; index++) {
    const worried = findStandingDoll("worried", index);
    const finalLength = worried.length * unitsPerPixel[index] * pxPerUnit;
    const doll = {
      ...makeStanding(index, finalLength),
      dead: makeDead(index, worried, finalLength),
    };
    for (const [state, { canvas, size }] of Object.entries(doll)) {
      doll[state] = { base64: await toWebp(canvas, quality), size };
    }
    results.push(doll);
  }
  return results;
}

// Runs in the browser. Cuts the far hills off a panorama tile: the rows above the horizon, which
// fade out from horizon[0] to horizon[1], with the plain sky keyed out. Makes the night version from
// it. Keeps both in window.panoramaTiles for finishPanorama.
async function cutFarTile({
  url,
  horizon,
  landPaints,
  cloudPaints,
  clouds,
  windows,
  skyHoles,
  nightLand,
  helpers,
}) {
  const { load, toOklch, ramp, isInBoxes, cleanEdges, repaint, turnLightOff } = new Function(
    `return (${helpers})()`,
  )();
  const image = await load(url);
  const width = image.width;
  const height = horizon[1];
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, width, height).data;

  // The sky is one plain color: the middle value of each channel in the top row. Flood fill from the
  // top edge and from the holes with pixels close to it, with a soft edge.
  function clearSky() {
    const skyColor = [0, 1, 2].map((channel) => {
      const row = Array.from({ length: width }, (_, x) => pixels[x * 4 + channel]);
      return row.sort((a, b) => a - b)[Math.floor(width / 2)];
    });
    const distance = (i) =>
      Math.hypot(...skyColor.map((value, channel) => pixels[i * 4 + channel] - value));
    const sky = new Uint8Array(width * height);
    const stack = [];
    for (let i = 0; i < width * height; i++) {
      const isHole = isInBoxes(skyHoles, i % width, Math.floor(i / width)) && distance(i) < 20;
      if (i < width || isHole) stack.push(i);
    }
    while (stack.length > 0) {
      const i = stack.pop();
      if (i < 0 || i >= width * height || sky[i] || distance(i) > 30) {
        continue;
      }
      sky[i] = 1;
      const x = i % width;
      if (x > 0) stack.push(i - 1);
      if (x < width - 1) stack.push(i + 1);
      stack.push(i - width, i + width);
    }
    // The light edge of a cloud is as light as the sky, but more colorful.
    const skyChroma = toOklch(skyColor).chroma;
    const cloudEdge = [1.15 * skyChroma, 1.4 * skyChroma];
    const alphas = new Uint8ClampedArray(width * height).fill(255);
    for (let i = 0; i < width * height; i++) {
      if (isInBoxes(clouds, i % width, Math.floor(i / width))) {
        alphas[i] = 255 * ramp(toOklch(pixels.subarray(i * 4, i * 4 + 3)).chroma, cloudEdge);
      } else if (sky[i]) {
        alphas[i] = 255 * ramp(distance(i), [18, 30]);
      }
    }
    alphas.forEach((alpha, i) => (pixels[i * 4 + 3] = alpha));
  }

  // A picture of these pixels that fades out at the horizon.
  function drawFaded(source) {
    const faded = source.slice();
    for (let y = horizon[0]; y < height; y++) {
      const fade = 1 - (y - horizon[0]) / (horizon[1] - horizon[0]);
      for (let x = 0; x < width; x++) faded[(y * width + x) * 4 + 3] *= fade;
    }
    const picture = new OffscreenCanvas(width, height);
    picture.getContext("2d").putImageData(new ImageData(faded, width, height), 0, 0);
    return picture;
  }

  clearSky();
  const sheet = { canvas, pixels, width, height };
  // Else a thin line of the old sky shows around the hills. Not on thin things such as the sails of
  // the mill: they are all edge.
  cleanEdges(sheet, skyHoles);
  repaint(sheet, landPaints);
  repaint(sheet, cloudPaints, clouds);
  const day = drawFaded(pixels);
  turnLightOff(sheet, nightLand, windows);
  const tile = { day, night: drawFaded(pixels) };
  window.panoramaTiles = [...(window.panoramaTiles ?? []), tile];
}

// Runs in the browser. Makes the felt grass of the ground from a clean patch of a tile: a piece that
// repeats without a seam. The patch is blend pixels bigger than the piece each way. Near its left and
// top edges, the piece blends into the pixels just past its right and bottom edges, so where two
// pieces meet, the pixels run on. The night piece is the day piece with the light off. Returns WebP
// for each mode.
async function makeGround({ url, ground, pxPerUnit, paints, nightLand, quality, helpers }) {
  const { load, resize, toWebp, repaint, turnLightOff } = new Function(`return (${helpers})()`)();
  const { x, y, width, height, blend } = ground;
  const patch = new OffscreenCanvas(width + blend, height + blend);
  patch.getContext("2d").drawImage(await load(url), -x, -y);
  const source = patch.getContext("2d").getImageData(0, 0, patch.width, patch.height).data;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  const data = context.createImageData(width, height);
  const read = (px, py, channel) => source[(py * patch.width + px) * 4 + channel];
  // A row of the piece: near the left edge it blends into the pixels past the right edge.
  const readRow = (px, py, channel) => {
    const share = Math.min(1, px / blend);
    if (share === 1) {
      return read(px, py, channel);
    }
    return read(px, py, channel) * share + read(px + width, py, channel) * (1 - share);
  };
  for (let py = 0; py < height; py++) {
    const share = Math.min(1, py / blend);
    for (let px = 0; px < width; px++) {
      for (let channel = 0; channel < 3; channel++) {
        let value = readRow(px, py, channel);
        if (share < 1) {
          value = value * share + readRow(px, py + height, channel) * (1 - share);
        }
        data.data[(py * width + px) * 4 + channel] = value;
      }
      data.data[(py * width + px) * 4 + 3] = 255;
    }
  }
  context.putImageData(data, 0, 0);
  const piece = { canvas, pixels: data.data, width, height };
  const save = () =>
    toWebp(resize(canvas, Math.round(width * pxPerUnit), Math.round(height * pxPerUnit)), quality);
  repaint(piece, paints);
  const day = await save();
  turnLightOff(piece, nightLand);
  return { day, night: await save() };
}

// Runs in the browser. Cuts the track parts off the track sheet, each at its width in the scene
// (or the sheet's own scale), with how far below its top edge its rails' middle line is.
async function cutTrackParts({ url, parts, widths, unitsPerPixel, pxPerUnit, quality, helpers }) {
  const { load, resize, toWebp, keyGreen } = new Function(`return (${helpers})()`)();
  const sheet = keyGreen(await load(url), true);
  const results = [];
  for (const part of parts) {
    const sheetWidth = part.right - part.left;
    const sheetHeight = part.bottom - part.top;
    const unitsAcross = widths[part.name] ?? sheetWidth * unitsPerPixel;
    const cut = new OffscreenCanvas(Math.ceil(sheetWidth), sheetHeight);
    cut
      .getContext("2d")
      .drawImage(
        sheet.canvas,
        part.left,
        part.top,
        sheetWidth,
        sheetHeight,
        0,
        0,
        sheetWidth,
        sheetHeight,
      );
    for (const { from, to, y } of part.gravelEnds ?? []) {
      cut.getContext("2d").clearRect(from - part.left, y - part.top, to - from, part.bottom - y);
    }
    const small = resize(
      cut,
      Math.round(unitsAcross * pxPerUnit),
      Math.round(sheetHeight * unitsPerPixel * pxPerUnit),
    );
    results.push({
      name: part.name,
      base64: await toWebp(small, quality),
      width: small.width,
      height: small.height,
      railsY: Math.round((part.railsY - part.top) * unitsPerPixel * pxPerUnit * 10) / 10,
    });
  }
  return results;
}

// Runs in the browser. The tiles were painted one by one, so where two meet, the grass can be a
// little lighter on one side. Near each seam, every row moves toward the colors both tiles have
// there, so the seam does not show. The last tile meets the first, so the track can loop. Then
// each tile shrinks to PX_PER_UNIT and returns as WebP, in the order they were painted.
async function finishPanorama({ pxPerUnit, quality, helpers }) {
  const { resize, toWebp } = new Function(`return (${helpers})()`)();
  // How many columns at an edge give its color, and how far in from the seam the change fades.
  const EDGE_COLUMNS = 24;
  const BLEND_WIDTH = 260;
  const tiles = window.panoramaTiles;
  const results = tiles.map(() => ({}));
  for (const mode of ["day", "night"]) {
    const canvases = tiles.map((tile) => tile[mode]);
    const { width, height } = canvases[0];
    const datas = canvases.map((canvas) =>
      canvas.getContext("2d").getImageData(0, 0, width, height),
    );
    // The middle value of each color in a row of the edge columns: a tree at the edge does not
    // move it much.
    const edgeColors = (pixels, firstColumn) => {
      const rows = [];
      for (let y = 0; y < height; y++) {
        const channels = [[], [], []];
        for (let x = firstColumn; x < firstColumn + EDGE_COLUMNS; x++) {
          const i = (y * width + x) * 4;
          if (pixels[i + 3] < 250) continue;
          for (let channel = 0; channel < 3; channel++) channels[channel].push(pixels[i + channel]);
        }
        rows.push(
          channels.map((values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]),
        );
      }
      return rows;
    };
    const shifts = tiles.map(() => ({ left: [], right: [] }));
    tiles.forEach((tile, index) => {
      const next = (index + 1) % tiles.length;
      const rightEdge = edgeColors(datas[index].data, width - EDGE_COLUMNS);
      const leftEdge = edgeColors(datas[next].data, 0);
      for (let y = 0; y < height; y++) {
        const a = rightEdge[y];
        const b = leftEdge[y];
        const isGround =
          a.every((value) => value !== undefined) && b.every((value) => value !== undefined);
        shifts[index].right.push(
          isGround ? a.map((value, channel) => (b[channel] - value) / 2) : [0, 0, 0],
        );
        shifts[next].left.push(
          isGround ? b.map((value, channel) => (a[channel] - value) / 2) : [0, 0, 0],
        );
      }
    });
    datas.forEach((data, index) => {
      const pixels = data.data;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < BLEND_WIDTH; x++) {
          const fade = 1 - x / BLEND_WIDTH;
          const left = (y * width + x) * 4;
          const right = (y * width + width - 1 - x) * 4;
          for (let channel = 0; channel < 3; channel++) {
            pixels[left + channel] += shifts[index].left[y][channel] * fade;
            pixels[right + channel] += shifts[index].right[y][channel] * fade;
          }
        }
      }
      canvases[index].getContext("2d").putImageData(data, 0, 0);
    });
    for (const [index, canvas] of canvases.entries()) {
      const small = resize(canvas, Math.round(width * pxPerUnit), Math.round(height * pxPerUnit));
      results[index][mode] = await toWebp(small, quality);
    }
  }
  return results;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const sizes = { pxPerUnit: PX_PER_UNIT, edgeBand: EDGE_BAND, sprites: {} };

  for (const [index, places] of TILES.entries()) {
    await page.evaluate(cutFarTile, {
      ...places,
      url: readSheet(`round11/panorama-day-tile-${index + 1}`),
      horizon: HORIZON,
      landPaints: LAND_PAINTS,
      cloudPaints: CLOUD_PAINTS,
      nightLand: NIGHT_LAND,
      helpers,
    });
  }
  const tiles = await page.evaluate(finishPanorama, {
    pxPerUnit: PX_PER_UNIT,
    quality: BACKDROP_QUALITY,
    helpers,
  });
  tiles.forEach((modes, index) => {
    for (const [mode, base64] of Object.entries(modes)) {
      saveImage(`hills/${mode}-${index + 1}`, base64);
    }
  });

  const ground = await page.evaluate(makeGround, {
    url: readSheet("round3/panorama-day-tile-1"),
    ground: GROUND,
    pxPerUnit: PX_PER_UNIT,
    paints: LAND_PAINTS,
    nightLand: NIGHT_LAND,
    quality: BACKDROP_QUALITY,
    helpers,
  });
  for (const [mode, base64] of Object.entries(ground)) {
    saveImage(`ground/${mode}`, base64);
  }

  const trackParts = await page.evaluate(cutTrackParts, {
    url: readSheet(TRACK_SHEET),
    parts: TRACK_PARTS,
    widths: TRACK_PART_WIDTHS,
    unitsPerPixel: TRACK_UNITS_PER_PIXEL,
    pxPerUnit: PX_PER_UNIT,
    quality: SPRITE_QUALITY,
    helpers,
  });
  for (const { name, base64, width, height, railsY } of trackParts) {
    saveImage(name, base64);
    sizes.sprites[name] = { width, height, railsY };
  }

  for (const job of JOBS) {
    const sheets = await page.evaluate(cutSheets, {
      urls: job.sheets.map(readSheet),
      unitsPerPixel: job.unitsPerPixel,
      pxPerUnit: PX_PER_UNIT,
      margin: job.margin ?? 6,
      alignBase: Boolean(job.alignBase),
      despillAll: Boolean(job.despillAll),
      lampBox: job.lampBox ?? null,
      middles: job.middles ?? null,
      edgeSide: job.edgeSide ?? null,
      edgeBand: EDGE_BAND,
      paints: job.paints ?? [],
      levers: job.levers ?? [],
      leverSize: job.leverSize ?? null,
      leverColors: LEVER_COLORS,
      quality: job.quality ?? SPRITE_QUALITY,
      helpers,
    });
    job.names.forEach((names, sheetIndex) => {
      if (sheets[sheetIndex].length !== names.length) {
        throw new Error(
          `${job.sheets[sheetIndex]}: found ${sheets[sheetIndex].length} sprites, expected ${names.length}.`,
        );
      }
      names.forEach((name, index) => {
        if (name === null) {
          return;
        }
        const { base64, size } = sheets[sheetIndex][index];
        saveImage(name, base64);
        sizes.sprites[name] = size;
      });
    });
  }

  for (const group of DOLL_GROUPS) {
    const { names, sheets, first = {}, unitsPerPixel, ownUnitsPerPixel = {} } = group;
    const dolls = await page.evaluate(cutDolls, {
      urls: Object.fromEntries(
        Object.entries(sheets).map(([state, sheet]) => [state, readSheet(sheet)]),
      ),
      first,
      unitsPerPixel: names.map((name) => ownUnitsPerPixel[name] ?? unitsPerPixel),
      pxPerUnit: PX_PER_UNIT,
      edgeBand: EDGE_BAND,
      paints: SKIN_PAINTS,
      quality: DOLL_QUALITY,
      helpers,
    });
    names.forEach((name, index) => {
      for (const [state, { base64, size }] of Object.entries(dolls[index])) {
        saveImage(`dolls/${name}/${state}`, base64);
        sizes.sprites[`dolls/${name}/${state}`] = size;
      }
    });
  }

  const sizesFile = path.join(OUT_FOLDER, "sizes.json");
  const formatOptions = { ...(await prettier.resolveConfig(sizesFile)), parser: "json" };
  writeFileSync(sizesFile, await prettier.format(JSON.stringify(sizes, null, 2), formatOptions));
  console.log(`Saved the images in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
