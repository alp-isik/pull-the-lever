// Where the toys of the sky are (Sky.jsx). left: the share of the window, from its left side. row: the top of the toy,
// in the rows of the far land, which every window shows from row 28 on (sky.css).

// The sun and the moon have the same place, in the middle of the free sky over the roofs (sky.css: .scene-sun). It is
// on the left, because the light of the dolls, the plants and the houses comes from the upper left, and beside
// the text above the scene, also on a phone.
export const LIGHT = { left: 0.2 };

// seconds: how long a cloud takes from one side of the window to the other. start: how far it is when the page opens,
// as a share of that.
export const CLOUDS = [
  { name: "cloud-wide", row: 34, seconds: 420, start: 0.72 },
  { name: "cloud-small", row: 58, seconds: 520, start: 0.42 },
  { name: "cloud-long", row: 44, seconds: 470, start: 0.06, size: 0.8 },
];

// Few, and none behind the text in the middle.
export const STARS = [
  { name: "star-four", left: 0.09, row: 62 },
  { name: "star-round", left: 0.31, row: 40 },
  { name: "star-five", left: 0.36, row: 72, size: 0.9 },
  { name: "star-round", left: 0.56, row: 84 },
  { name: "star-four", left: 0.66, row: 42, size: 0.9 },
  { name: "star-five", left: 0.8, row: 58 },
  { name: "star-round", left: 0.9, row: 38 },
];
