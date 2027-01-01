// Where the toys of the sky are (Sky.jsx). left: the share of the window, from its left side. row: the top of the toy,
// in the rows of the far land, which every window shows from row 31 on (scene.css).

// The sun and the moon have the same place, in the middle of the free sky over the roofs (sky.css: .scene-sun). It is
// on the left, because the light of the dolls and the houses comes from the upper left, and beside
// the title of the front page and the number of the dilemma, also on a phone. There the window shows less of
// the land, so at the same place they would be behind a tower of Oslo and of Melbourne.
export const LIGHT = { wide: { left: 0.12 }, phone: { left: 0.075 } };

// seconds: how long a cloud takes from one side of the window to the other. start: how far it is when the page opens,
// as a share of that. The dark lower rim of each one is lower than the text above the scene, which stays easy to read.
export const CLOUDS = [
  { name: "cloud-wide", row: 34, seconds: 420, start: 0.72 },
  { name: "cloud-small", row: 58, seconds: 520, start: 0.42 },
  { name: "cloud-long", row: 56, seconds: 470, start: 0.06, size: 0.8 },
];

// Few, high enough to stand free over the roofs, and none behind the text in the middle.
export const STARS = [
  { name: "star-four", left: 0.21, row: 56 },
  { name: "star-round", left: 0.31, row: 38 },
  { name: "star-five", left: 0.36, row: 62, size: 0.9 },
  { name: "star-round", left: 0.58, row: 58 },
  { name: "star-four", left: 0.66, row: 40, size: 0.9 },
  { name: "star-five", left: 0.73, row: 60 },
  { name: "star-round", left: 0.9, row: 38 },
];
