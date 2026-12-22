// The sheets with the plants (cut/plants.js).
import { NIGHT_PLANTS } from "../palette.js";

// The plants in the grass, the single flowers and the wild ones: green-screen sheets, each with a plant in each
// cell, in this order. null: a plant that the game does not use. columnEnds, rowEnds: the sheet pixels where
// each column and each row of cells ends. All plants of a sheet get one scale. A person on a track is about
// 60 units wide and 85 tall. night: how dark they get (palette.js).
export const PLANT_SHEETS = [
  {
    source: "round17/single-flowers-leaves",
    columnEnds: [444, 887, 1331, 1774],
    rowEnds: [444, 887],
    unitsPerPixel: 0.0963,
    night: NIGHT_PLANTS,
    plants: ["daisy", "buttercup", "poppy", "cornflower", "cosmos", "violet", "marigold", "tulip"],
  },
  {
    source: "round31/plants-1",
    columnEnds: [488, 880, 1270, 1774],
    rowEnds: [450, 887],
    unitsPerPixel: 0.26,
    night: NIGHT_PLANTS,
    plants: ["fern", "bush", "meadow-grass", "berries", "hosta", "clover", "stone", null],
  },
  {
    source: "round31/plants-2",
    columnEnds: [590, 1160, 1774],
    rowEnds: [403, 887],
    unitsPerPixel: 0.237,
    night: NIGHT_PLANTS,
    plants: ["leafy-bush", "tall-grass", "blossom-bush", "feather-grass", "low-fern", "heather"],
  },
];
