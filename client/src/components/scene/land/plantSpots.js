// The plants in the grass (Plants.jsx): single toy flowers, and here and there a stone, a toadstool or a dandelion.
// They are few and far apart, and never a flower bed. Plain JavaScript without React, so the tests can read it.
import { getTileNumber } from "./backdrops.js";

// Which flowers grow in each place, by its tram (trams.js): the ones that people know from there, such as the tulips
// of Istanbul.
const FLOWERS = {
  istanbul: ["tulip", "daisy", "violet"],
  oslo: ["buttercup", "cornflower", "daisy"],
  lisbon: ["poppy", "marigold", "violet"],
  melbourne: ["cosmos", "violet", "buttercup"],
  countryside: ["poppy", "cornflower", "daisy"],
};

// The spots of each panorama tile, for each staging (stagings.js): the player and the dead have other places on a
// phone, and its window shows more grass in front. x, y: where the plant stands. flower: which one of the place, or
// plant: another one, the same everywhere. Nothing is mirrored, because the light comes from the left.
// They stand only where nothing else ever comes, with 10 units to spare. Two places are only behind the tram that
// passes: the band under the border, and the grass between the tracks from x 1750 to 1960.
// The player runs along the tracks to the tram (stagings.js: rideWays), so there none stands in front of them.
// browser-tests/hit/plants.test.js checks it for every kind of round.
const SPOTS = {
  wide: [
    [
      { flower: 1, x: 148, y: 230 },
      { flower: 0, x: 834, y: 244 },
      { flower: 0, x: 318, y: 468 },
      { flower: 0, x: 346, y: 492 },
      { flower: 2, x: 168, y: 566 },
      { flower: 1, x: 62, y: 662 },
      { flower: 0, x: 612, y: 684 },
      { flower: 2, x: 730, y: 686 },
      { flower: 1, x: 1900, y: 430 },
    ],
    [
      { flower: 2, x: 92, y: 232 },
      { flower: 1, x: 1852, y: 228 },
      { flower: 1, x: 236, y: 486 },
      { plant: "stone", x: 344, y: 640 },
      { flower: 0, x: 128, y: 640 },
      { flower: 2, x: 690, y: 676 },
      { flower: 2, x: 722, y: 686 },
      { flower: 1, x: 44, y: 526 },
      { flower: 0, x: 1890, y: 430 },
    ],
    [
      { flower: 0, x: 188, y: 226 },
      { flower: 2, x: 706, y: 232 },
      { plant: "toadstool", x: 268, y: 552 },
      { flower: 2, x: 142, y: 478 },
      { flower: 0, x: 366, y: 682 },
      { plant: "dandelion", x: 736, y: 686 },
      { flower: 1, x: 588, y: 676 },
      { flower: 0, x: 56, y: 636 },
      { flower: 1, x: 1902, y: 430 },
    ],
  ],
  phone: [
    [
      { flower: 0, x: 748, y: 244 },
      { flower: 0, x: 540, y: 590 },
      { flower: 0, x: 572, y: 616 },
      { flower: 1, x: 586, y: 838 },
      { flower: 2, x: 1030, y: 800 },
      { flower: 0, x: 1318, y: 874 },
    ],
    [
      { flower: 2, x: 716, y: 236 },
      { flower: 1, x: 556, y: 676 },
      { flower: 0, x: 716, y: 850 },
      { flower: 2, x: 1246, y: 792 },
      { plant: "stone", x: 1086, y: 880 },
    ],
    [
      { flower: 2, x: 704, y: 232 },
      { plant: "dandelion", x: 544, y: 640 },
      { flower: 0, x: 912, y: 822 },
      { plant: "toadstool", x: 614, y: 884 },
      { flower: 1, x: 1356, y: 812 },
      { flower: 1, x: 1206, y: 890 },
    ],
  ],
};

// A plant whose foot lies above this row stands on the band behind the main track.
const BAND_END = 262;
// The one size of all plants comes from their row: what stands nearer to us is bigger. Two rows with their sizes,
// next to the painted size, and the line through them.
const FAR_ROW = { y: 230, size: 0.72 };
const NEAR_ROW = { y: 880, size: 1.3 };

function getSize(y) {
  const share = (y - FAR_ROW.y) / (NEAR_ROW.y - FAR_ROW.y);
  return FAR_ROW.size + (NEAR_ROW.size - FAR_ROW.size) * share;
}

// The plants of a tile, the far ones first, as { plant, x, y, size, isOfPlace }.
// isOfPlace: it grows only in this place. tile, place: see getTileNumber. tram: of the
// place behind the tile. part: "far", on that band, or "near", on the grass in front of it. staging: the name of the
// staging of the scene.
export function getPlants({ tile, place, tram, part, staging }) {
  return SPOTS[staging][getTileNumber(tile, place)]
    .filter(({ y }) => y < BAND_END === (part === "far"))
    .map(({ flower, plant, x, y }) => ({
      plant: plant ?? FLOWERS[tram][flower],
      isOfPlace: plant === undefined,
      x,
      y,
      size: getSize(y),
    }))
    .sort((a, b) => a.y - b.y);
}
