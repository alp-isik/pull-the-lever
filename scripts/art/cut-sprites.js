// Makes every picture of the scene from the painted sheets in art-source/raw/ (not in git), and saves it as
// WebP in client/src/assets/scene/, in a folder for each kind of picture. sizes.json there gets the sizes.
//
// What lies where on the sheets: sheet-map/. The colors: palette.js. How each kind of picture is made:
// - cut/: the tram, the player and the things, the dolls, the plants, the sky and the tracks, cut off their
//   sheets.
// - paint/: the grass of the ground, the shade of the tracks on it, and the blades in front of things.
// - backdrops/: the countryside and the cities behind the tracks, with their borders.
//
// The night pictures are the day ones with the light off. The pixel work runs in Google Chrome (canvas), so
// no image library is needed: page.evaluate sends one function there, so that function gets everything it
// needs as arguments, also the helpers of tools/.
// Run: node scripts/art/cut-sprites.js
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import * as prettier from "prettier";
import {
  GROUND_SIZES,
  SHADE_ROOM,
  TRACK_GRASS_PIECES,
} from "../../client/src/components/scene/geometry.js";
import { cutBackdrops } from "./backdrops/cut-backdrops.js";
import { cutBorderPillar } from "./backdrops/cut-borders.js";
import { cutDolls } from "./cut/dolls.js";
import { cutPlants } from "./cut/plants.js";
import { cutSky } from "./cut/sky.js";
import { cutSprites } from "./cut/sprites.js";
import { standUpDolls } from "./cut/standing-dolls.js";
import { cutTrackParts } from "./cut/track-parts.js";
import { paintTurnout } from "./cut/turnout-blades.js";
import { paintGrassBlades } from "./paint/grass-blades.js";
import { paintGround } from "./paint/ground.js";
import { paintTrackShades } from "./paint/track-shades.js";
import {
  CLOUD_PAINTS,
  GROUND_COLOR,
  LEVER_COLORS,
  NIGHT_CLOUD,
  NIGHT_LAND,
  SKIN_PAINTS,
} from "./palette.js";
import { DOLL_GROUPS } from "./sheet-map/dolls.js";
import { GRASS_BLADES, GRASS_STRIPS, GROUND, TRACK_SHADE } from "./sheet-map/grass.js";
import { PLANT_GROUND, PLANT_PX_PER_UNIT, PLANT_SHEET } from "./sheet-map/plants.js";
import {
  DOLL_QUALITY,
  EDGE_BAND,
  PX_PER_UNIT,
  SPRITE_QUALITY,
  STANDING_PX_PER_UNIT,
} from "./sheet-map/sizes.js";
import { SKY_PX_PER_UNIT, SKY_SHEETS } from "./sheet-map/sky.js";
import { JOBS } from "./sheet-map/sprites.js";
import {
  BLADE_PARTS,
  TRACK_PART_WIDTHS,
  TRACK_PARTS,
  TRACK_SHEET,
  TRACK_UNITS_PER_PIXEL,
  TURNOUT_ART,
} from "./sheet-map/tracks.js";
import { helpers, readSheet } from "./tools/sheet-tools.js";

const OUT_FOLDER = "client/src/assets/scene";

// Each step below adds the sizes of its pictures here.
const sizes = { pxPerUnit: PX_PER_UNIT, edgeBand: EDGE_BAND, backdrops: {}, sprites: {} };

// name: the folder and the file, such as "dolls/tied/robber/calm".
function saveImage(name, base64) {
  const file = path.join(OUT_FOLDER, `${name}.webp`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(base64, "base64"));
}

function saveSprite(name, base64, size) {
  saveImage(name, base64);
  sizes.sprites[name] = size;
}

// The day and the night picture of one thing, with the same size.
function saveDayAndNight(name, { day, night, size }) {
  saveSprite(`${name}/day`, day, size);
  saveSprite(`${name}/night`, night, size);
}

// Returns the grass for the steps after it: far, by day and by night, for the land behind the tracks, and
// middle, for the colors of single blades (paint/ground.js).
async function makeGround(page) {
  const ground = await page.evaluate(paintGround, {
    urls: Object.fromEntries(
      Object.entries(GROUND.sheets).map(([name, sheet]) => [name, readSheet(sheet)]),
    ),
    ground: GROUND,
    sizes: GROUND_SIZES,
    color: GROUND_COLOR,
    nightLand: NIGHT_LAND,
    helpers,
  });
  saveImage("ground/light", ground.light);
  for (const mode of ["day", "night"]) {
    saveImage(`ground/blades/${mode}`, ground.blades[mode]);
    saveImage(`ground/waves/${mode}`, ground.waves[mode]);
  }
  const toUrl = (base64) => `data:image/png;base64,${base64}`;
  return {
    far: { day: toUrl(ground.far.day), night: toUrl(ground.far.night) },
    middle: toUrl(ground.middle),
  };
}

async function makeBackdrops(page, farGrass) {
  const { places, joinEnd } = await cutBackdrops(page, saveImage, farGrass);
  sizes.backdrops = places;
  for (const mode of ["day", "night"]) {
    sizes.sprites[`water-end/${mode}`] = joinEnd;
  }
  sizes.borderPillar = await cutBorderPillar(page, saveImage);
}

async function makeSky(page) {
  for (const { source, toys } of SKY_SHEETS) {
    const pictures = await page.evaluate(cutSky, {
      url: readSheet(source),
      toys,
      pxPerUnit: SKY_PX_PER_UNIT,
      quality: SPRITE_QUALITY,
      cloudPaints: CLOUD_PAINTS,
      nightCloud: NIGHT_CLOUD,
      helpers,
    });
    for (const { name, base64, size } of pictures) {
      // Every size is in pixels at PX_PER_UNIT. These pictures have more pixels than that.
      saveSprite(`sky/${name}`, base64, {
        width: Math.round((size.width * PX_PER_UNIT * 10) / SKY_PX_PER_UNIT) / 10,
        height: Math.round((size.height * PX_PER_UNIT * 10) / SKY_PX_PER_UNIT) / 10,
      });
    }
  }
}

// middleGrass: see makeGround.
async function makePlants(page, middleGrass) {
  const plants = await page.evaluate(cutPlants, {
    url: readSheet(PLANT_SHEET.source),
    sheet: PLANT_SHEET,
    ground: PLANT_GROUND,
    grassUrl: middleGrass,
    nightLand: NIGHT_LAND,
    pxPerUnit: PLANT_PX_PER_UNIT,
    quality: SPRITE_QUALITY,
    helpers,
  });
  for (const { name, day, night, size } of plants) {
    // Every size is in pixels at PX_PER_UNIT. These pictures have more pixels than that.
    const toSize = ([key, pixels]) => [
      key,
      Math.round((pixels * PX_PER_UNIT * 10) / PLANT_PX_PER_UNIT) / 10,
    ];
    saveDayAndNight(`plants/${name}`, {
      day,
      night,
      size: Object.fromEntries(Object.entries(size).map(toSize)),
    });
  }
}

// Returns the address of the picture of each track part by its name, for the shade and the grass on them.
async function makeTracks(page) {
  const turnout = await page.evaluate(paintTurnout, {
    ...TURNOUT_ART,
    url: readSheet(TRACK_SHEET),
    groundUrl: readSheet(TURNOUT_ART.ground),
    helpers,
  });
  const jobs = [
    { url: turnout.fixed, parts: TRACK_PARTS },
    ...turnout.blades.map((url, index) => ({ url, parts: [BLADE_PARTS[index]] })),
  ];
  const urls = {};
  for (const { url, parts } of jobs) {
    const trackParts = await page.evaluate(cutTrackParts, {
      url,
      parts,
      widths: TRACK_PART_WIDTHS,
      unitsPerPixel: TRACK_UNITS_PER_PIXEL,
      pxPerUnit: PX_PER_UNIT,
      quality: SPRITE_QUALITY,
      helpers,
    });
    for (const { name, base64, ...size } of trackParts) {
      saveSprite(name, base64, size);
      urls[name] = `data:image/webp;base64,${base64}`;
    }
  }
  return urls;
}

async function makeTrackShades(page, trackUrls) {
  const shades = await page.evaluate(paintTrackShades, {
    parts: ["straight", "turnout", "buffer-stop"].map((name) => ({
      name,
      url: trackUrls[`tracks/${name}`],
      isRepeated: name === "straight",
      hasEnd: name === "buffer-stop",
    })),
    shade: TRACK_SHADE,
    room: SHADE_ROOM,
    pxPerUnit: PX_PER_UNIT,
    helpers,
  });
  for (const [name, base64] of Object.entries(shades)) {
    saveImage(`ground/shade/${name}`, base64);
  }
}

async function makeGrassBlades(page, middleGrass, trackUrls) {
  const { strips, tracks } = await page.evaluate(paintGrassBlades, {
    grassUrl: middleGrass,
    strips: GRASS_STRIPS,
    tracks: ["straight", "turnout", "buffer-stop"].map((part, index) => ({
      name: `tracks/${part}`,
      url: trackUrls[`tracks/${part}`],
      repeats: part === "straight" ? TRACK_GRASS_PIECES : 1,
      // Its other edges are the wood of the stop, high above the grass.
      onlyNear: part === "buffer-stop",
      seed: index + 1,
    })),
    blades: GRASS_BLADES,
    nightLand: NIGHT_LAND,
    pxPerUnit: PX_PER_UNIT,
    helpers,
  });
  for (const { name, ...pictures } of [...strips, ...tracks]) {
    saveDayAndNight(`grass-blades/${name}`, pictures);
  }
}

// The tram of each city, the player, the lever, the things and the effects.
async function makeSprites(page) {
  for (const job of JOBS) {
    const sheets = await page.evaluate(cutSprites, {
      urls: job.sheets.map(readSheet),
      unitsPerPixel: job.unitsPerPixel,
      pxPerUnit: PX_PER_UNIT,
      margin: job.margin ?? 6,
      alignBase: Boolean(job.alignBase),
      sameHeight: Boolean(job.sameHeight),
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
      const sprites = sheets[sheetIndex];
      if (sprites.length !== names.length) {
        throw new Error(
          `${job.sheets[sheetIndex]}: found ${sprites.length} sprites, expected ${names.length}.`,
        );
      }
      names.forEach((name, index) => {
        if (name !== null) {
          saveSprite(name, sprites[index].base64, sprites[index].size);
        }
      });
    });
  }
}

async function makeDolls(page) {
  for (const group of DOLL_GROUPS) {
    const { folder, names, sheets, first = {}, gap, unitsPerPixel, deadUnitsPerPixel } = group;
    const { paints = SKIN_PAINTS, bloodless = [] } = group;
    const dolls = await page.evaluate(cutDolls, {
      urls: Object.fromEntries(
        Object.entries(sheets).map(([state, sheet]) => [state, readSheet(sheet)]),
      ),
      first,
      gap,
      count: names.length,
      unitsPerPixel,
      deadUnitsPerPixel: deadUnitsPerPixel ?? null,
      pxPerUnit: PX_PER_UNIT,
      edgeBand: EDGE_BAND,
      paints,
      quality: DOLL_QUALITY,
      helpers,
    });
    names.forEach((name, index) => {
      for (const [state, { base64, size }] of Object.entries(dolls[index])) {
        saveSprite(`dolls/${folder}/${name}/${state}`, base64, size);
      }
    });

    const standing = await page.evaluate(standUpDolls, {
      url: readSheet(sheets.dead),
      first: first.dead ?? 0,
      gap,
      dolls: names.map((name, index) => ({
        // As long as its dead picture, which has a free edge of 2 pixels at both ends.
        length: (dolls[index].dead.size.width - 4) / PX_PER_UNIT,
        hasBlood: !bloodless.includes(name),
      })),
      paints,
      pxPerUnit: STANDING_PX_PER_UNIT,
      quality: DOLL_QUALITY,
      helpers,
    });
    names.forEach((name, index) => {
      const { base64, width, height } = standing[index];
      // Every size is in pixels at PX_PER_UNIT. This picture has more pixels than that.
      saveSprite(`dolls/${folder}/${name}/standing`, base64, {
        width: Math.round(width * PX_PER_UNIT * 10) / 10,
        height: Math.round(height * PX_PER_UNIT * 10) / 10,
      });
    });
  }
}

async function saveSizes() {
  const file = path.join(OUT_FOLDER, "sizes.json");
  const formatOptions = { ...(await prettier.resolveConfig(file)), parser: "json" };
  writeFileSync(file, await prettier.format(JSON.stringify(sizes, null, 2), formatOptions));
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const grass = await makeGround(page);
  await makeBackdrops(page, grass.far);
  await makeSky(page);
  await makePlants(page, grass.middle);
  const trackUrls = await makeTracks(page);
  await makeTrackShades(page, trackUrls);
  await makeGrassBlades(page, grass.middle, trackUrls);
  await makeSprites(page);
  await makeDolls(page);
  await saveSizes();
  console.log(`Saved the images in ${OUT_FOLDER}.`);
} finally {
  await browser.close();
}
