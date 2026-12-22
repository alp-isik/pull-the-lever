// The sheet with the plants (cut/plants.js).
import { NIGHT_PLANTS } from "../palette.js";

// The single toy flowers, and the toadstool and the stone between them: one painting, so all of them have the same
// wood, the same light from the upper left and one scale. Each stands in a cell, in this order. null: one that the
// game does not use. columnEnds, rowEnds: the sheet pixels where each column and each row of cells ends. A person on a
// track is about 60 units wide and 85 tall. night: how dark they get (palette.js).
// foot: how deep a plant stands in the grass, in units. A flower has a bare stem under its leaves, so no blade of
// grass hides a leaf.
export const PLANT_SHEET = {
  source: "round35/plants-clear",
  columnEnds: [384, 768, 1152, 1536],
  rowEnds: [341, 670, 1024],
  unitsPerPixel: 0.155,
  night: NIGHT_PLANTS,
  foot: { flower: 6, solid: 3 },
  plants: [
    ...["daisy", "buttercup", "poppy", "cornflower"],
    ...["cosmos", "violet", "marigold", "tulip"],
    ...[null, "dandelion", "toadstool", "stone"],
  ],
  // They have no stem, but a wide foot.
  solids: ["toadstool", "stone"],
};

// A plant stands near to the viewer on a phone, so it gets more pixels than PX_PER_UNIT.
export const PLANT_PX_PER_UNIT = 1.7;

// The grass around the foot of a plant (cut/plants.js), sizes in units.
// blades: a few real blades in front of the foot, in the colors of the grass around it: how many for each unit of its
//   width, and how many more, how high they reach above the ground, how wide they are and how far they lean.
// shade, rootFade: of a blade, see paintBlade in sheet-tools.js.
// shadow: it falls to the right, away from the sun, and a little toward us: how far it leans over and how flat it
//   lies, as a share of the height of the plant, and how soft it is. contact: the dark spot around the foot, past
//   its sides. day, night: how solid both are.
export const PLANT_GROUND = {
  blades: { perUnit: 0.6, more: 4, height: [4, 9.5], width: [1.8, 3], lean: 34 },
  shade: [0.85, 1.3],
  rootFade: 0.3,
  shadow: { lean: 0.5, flat: 0.13, blur: 1.1, color: [20, 45, 10] },
  contact: { past: 4, height: 6 },
  day: { shadow: 0.36, contact: 0.36 },
  night: { shadow: 0.4, contact: 0.5 },
};
