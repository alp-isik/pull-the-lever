// The plants in the grass, single flowers and wild plants (Plants.jsx): one picture for each panorama tile
// (backdrops.js), each with a character of its own. A blank line starts a new group. plant: its pictures in
// assets/scene/plants/. x, y: the middle of its foot. size: its share of the painted size, 1 if there is none.
// isMirrored: it is drawn mirrored. only: it stands there in one staging (stagings.js): the player and the dead
// have other places on a phone, and its window shows more grass in front.
// The scene has 3 depths, and the plants get bigger to the front: a few low ones on the band under the border,
// one or two bigger ones with a flower near them left of the turnout's curve, and the tallest along the
// bottom edge, which cuts them off softly in a low window. Few of them, with open grass between the groups: the
// dolls, the player and the lever stay the first things a player sees.
// They stand only where nothing else ever comes, with 10 units to spare. Two places are only behind the tram that
// passes: the band, and the grass between the tracks from x 1750 on. browser-tests/hit/plants.test.js checks it for every kind of round.
const PLANT_SPOTS = [
  // Tall grass and poppies.
  [
    { plant: "berries", x: 132, y: 230, size: 0.58 },

    { plant: "stone", x: 362, y: 240, size: 0.54 },

    { plant: "clover", x: 836, y: 246, size: 0.58, only: "wide" },
    { plant: "clover", x: 748, y: 246, size: 0.58, only: "phone" },

    { plant: "bush", x: 1828, y: 228, size: 0.62 },

    { plant: "tall-grass", x: 304, y: 486, size: 0.88 },
    { plant: "poppy", x: 238, y: 480, size: 1.05, isMirrored: true },
    { plant: "poppy", x: 212, y: 498, size: 1.2 },

    { plant: "cornflower", x: 694, y: 526, size: 1.15, only: "wide" },

    { plant: "feather-grass", x: 104, y: 664, size: 0.96 },

    { plant: "meadow-grass", x: 752, y: 660, size: 0.96, only: "wide" },

    { plant: "clover", x: 1936, y: 427, size: 0.62 },

    { plant: "hosta", x: 1010, y: 712, size: 0.81, only: "wide" },

    { plant: "heather", x: 1560, y: 716, size: 0.85 },

    { plant: "poppy", x: 536, y: 640, size: 1.25, only: "phone" },
    { plant: "poppy", x: 574, y: 664, size: 1.35, isMirrored: true, only: "phone" },

    { plant: "tall-grass", x: 560, y: 880, size: 1.15, only: "phone" },
    { plant: "cornflower", x: 640, y: 868, size: 1.4, only: "phone" },

    { plant: "hosta", x: 1290, y: 900, size: 1.1, only: "phone" },
  ],
  // Ferns and stones.
  [
    { plant: "stone", x: 74, y: 232, size: 0.62 },

    { plant: "low-fern", x: 566, y: 226, size: 0.54 },

    { plant: "stone", x: 798, y: 222, size: 0.5, only: "wide" },
    { plant: "stone", x: 730, y: 222, size: 0.5, only: "phone" },

    { plant: "heather", x: 1846, y: 230, size: 0.54 },

    { plant: "fern", x: 342, y: 480, size: 0.85 },
    { plant: "stone", x: 246, y: 490, size: 0.77 },
    { plant: "violet", x: 304, y: 522, size: 1.15 },

    { plant: "tulip", x: 96, y: 470, size: 1.1 },

    { plant: "hosta", x: 150, y: 656 },

    { plant: "fern", x: 788, y: 670, size: 0.96, only: "wide" },
    { plant: "stone", x: 708, y: 648, size: 0.85, only: "wide" },
    { plant: "marigold", x: 746, y: 592, size: 1.1, only: "wide" },

    { plant: "low-fern", x: 1896, y: 428, size: 0.54 },

    { plant: "bush", x: 1236, y: 716, size: 0.81, only: "wide" },

    { plant: "fern", x: 552, y: 668, size: 1.05, only: "phone" },
    { plant: "marigold", x: 624, y: 690, size: 1.3, only: "phone" },

    { plant: "stone", x: 590, y: 880, size: 1.1, only: "phone" },
    { plant: "violet", x: 668, y: 892, size: 1.4, only: "phone" },

    { plant: "bush", x: 1326, y: 904, size: 1.1, only: "phone" },
  ],
  // Clover and daisies.
  [
    { plant: "daisy", x: 160, y: 238, size: 0.8 },
    { plant: "clover", x: 214, y: 224, size: 0.58 },

    { plant: "heather", x: 704, y: 218, size: 0.54 },

    { plant: "bush", x: 922, y: 242, size: 0.58, only: "wide" },
    { plant: "bush", x: 608, y: 242, size: 0.58, only: "phone" },

    { plant: "stone", x: 1836, y: 226, size: 0.54 },

    { plant: "clover", x: 286, y: 474, size: 0.81 },
    { plant: "daisy", x: 220, y: 464, size: 1.1 },
    { plant: "daisy", x: 196, y: 494, size: 1.2, isMirrored: true },

    { plant: "blossom-bush", x: 734, y: 520, size: 0.81, only: "wide" },

    { plant: "cosmos", x: 792, y: 630, size: 1.2, only: "wide" },

    { plant: "buttercup", x: 92, y: 524, size: 1.1 },

    { plant: "leafy-bush", x: 100, y: 654 },

    { plant: "tall-grass", x: 322, y: 664, size: 0.96, isMirrored: true },

    { plant: "daisy", x: 1984, y: 427, size: 0.85 },

    { plant: "low-fern", x: 1350, y: 718, size: 0.77, only: "wide" },

    { plant: "blossom-bush", x: 556, y: 664, size: 0.95, only: "phone" },
    { plant: "cosmos", x: 634, y: 690, size: 1.35, only: "phone" },

    { plant: "daisy", x: 548, y: 872, size: 1.4, only: "phone" },
    { plant: "daisy", x: 592, y: 892, size: 1.5, isMirrored: true, only: "phone" },

    { plant: "low-fern", x: 1280, y: 902, size: 1.1, only: "phone" },
  ],
];

// A plant whose foot lies above this row stands on the band behind the main track.
const BAND_END = 262;

// The plants of a tile, from 0, on that band ("far"), or on the grass in front of it ("near"). staging: the name of
// the staging of the scene.
export function getPlantSpots(tile, part, staging) {
  return PLANT_SPOTS[tile]
    .filter(({ y }) => y < BAND_END === (part === "far"))
    .filter(({ only }) => only === undefined || only === staging);
}
